# Decisions and why

The choices that shaped the project, each with its reason. `HISTORY.md` has the detail build by build; this is the
short version to read first. File names in brackets are build 78's, in `legacy/src` at
the git tag `build-78`.

## The product

1. **A survival game on a coral atoll**, in the spirit of The Long Dark and Green Hell. Until build 78 it was a
   scene to walk, swim and dive in. The scene is the foundation, not a throwaway.
2. **Phone first, one HTML page.** Ryan plays and reviews on his phone by opening a link. Everything is judged
   there: look, motion, frame rate.
3. **Photo-real, matched to references.** Ryan supplies photographs; passes continue until the scene matches.
4. **The player builds what stands on the island.** The hut, boat and props were removed in build 69. A castaway's
   camp (lean-to, fire, stone ring) exists in code behind `CAMP = false` [00_config.js, 50_props.js, 48_fire.js]
   as a starting point for things the player will make or repair.

## Time, weather, wind

5. **A day lasts ten minutes** [34_sky.js]. It advances by real elapsed time, so a slow phone still gets a
   ten-minute day.
6. **Weather cycles on its own**, at a pace that suits the day: clear, slightly cloudy, cloudy. Light rain, heavy
   rain and storm are planned.
7. **Wind has four strengths**, cycling on its own, and drives three things. It never changes the swell.

   | Wind | Water surface | Clouds | Lagoon shore |
   |---|---|---|---|
   | none | glass: a flat mirror | still | quiet lapping film |
   | low | lightly textured | slow drift | quiet lapping film |
   | medium | the usual ripple | faster | small flat waves breaking |
   | high | choppy, whitecaps | fastest, and they change shape faster | waves with real height |

   Vegetation sways with the wind as well. Storm strengths come later.
8. **A menu on the corner button** sets time of day, cloud cover, wind and sound directly, for testing.

## The sea

9. **The swell is a model, not a simulation**, driven by the sea floor. Two swells come from the south. Where
   and when each wave breaks is read from pictures of the real sea floor's depth and of the swell's arrival times
   (`sea-floor-pictures.ts`), so the waves follow whatever the ground becomes. Each wave has its own size; it
   breaks where it is 0.78 of the depth high, with a falling lip where the floor rises abruptly and a crumbling
   crest where it rises gently; its breaking runs on seconds (the lip falls as gravity has it); then it crosses
   the reef flat as white water and breaks again on the sand. `ROADMAP_HISTORY.md` has the design; the notes for builds
   28, 29 and 78 describe the model it replaced.
10. **The wave model exists twice**, in the shader that moves the mesh and in the program for everything else
    (swimming height, spray, footprints). Both read the same pictures, and the sizes and timing are written once
    for both (`wave-timing/timing.glsl`); the shapes are written in each, and a test compares them on the GPU.
11. **Water is three meshes sharing one shader.** A flat far sea with holes cut in the shader; a ring of wave mesh
    round the atoll in 16 sectors of three tiles with three levels of detail; a strip along the lagoon shore that is lifted only
    in a high wind [38_water.js]. (Since 129 the flat sea is two sheets, and has no holes.)
12. **Shade it if it is flat, model it if it has height.** Ripples, swell lines far out, whitecaps and the lagoon's
    medium-wind waves are shading. Anything that must occlude or show a silhouette is mesh.
13. **Whitecaps are drawn as crests that stand up**, not as flat foam. Flat foam is invisible from a beach beyond
    about 100 m; a real whitecap shows because it stands half a metre proud. (Build 75.)
14. **The sand shader owns the water's edge.** See the hard rule in `CLAUDE.md`. (Build 76.)
15. **One small repeating texture, read several times** at different sizes and angles, gives ripples, foam lace and
    the net of light on the sea floor without a visible repeat [22_detail.js].
16. **What the water does to the look of a thing under it has one owner for each eye.** A thing's own shader
    draws only the light that reaches it, dimmer and with its red lost by depth: sand, rock and coral alike
    (`light-under-sea.glsl`).
    **To an eye under water it is the water between the two that counts**, by the distance, red first, with
    the water's own light put in its place (`through-water.glsl`). Everything takes that from three.js's fog,
    which is given a second case (`sea/water-as-fog.ts`), so that no material needs telling. three.js hands a
    material the fog's colour, its near and its far and nothing more, so being under water is said by a fog
    that begins behind the eye; another kind of fog would say it plainly, but three.js compiles every shader
    again when the kind of fog changes. (20 November 2026.)
    **To an eye above the sea it is the sea's surface that draws all of it**, over a picture of what is
    under the sea that is drawn before each frame (`sea/under-water-picture.ts`): the surface reads the
    picture a little to one side, as its ripples bend the eye's line, and greys each thing, puts the water's
    glow before it and hides it in the water's colour, by that thing's own depth
    (`shaders/shared/water-veil.glsl`). Into that picture every thing under the sea is drawn on the line it
    seems to lie on through a flat surface (`shaders/shared/raised-through-surface.glsl`), since the picture
    is drawn by straight lines and the eye's line is bent down at the surface: without that, an eye looking
    down a slope that falls away saw past it to the deep. (On that line, further off, at its own depth: not
    raised where it stands, as it was until 26 November 2026. Only corners are moved, and raised each by
    its own amount a level floor was no longer level between them.) What lies so deep that the surface
    always covers it is drawn into that picture and not onto the screen. (And what stands a little out of the sea is drawn
    lower by the same rule, so that the sand at a waterline, between a corner that is moved and one that is
    not, stays where it is; the surface allows for it where a wave has run up a beach.) Other engines measure the water in front of a thing from the scene's
    depth behind the surface, which may not be read here (`DEVICE_NOTES.md`): so each thing writes its depth
    under the sea beside its colour, through the same place in every material that fogs it
    (`sea/water-as-fog.ts`), which needs two numbers three.js does not hand a material: they are one uniform
    whose value is a typed array that every material shares.
    It was arrived at the long way, in one day. First the surface alone hid things, by the depth under each
    spot of itself: a coral head was hidden by the depth of the sand beside it, and a pool's rim was the edge
    of a lid. Then each thing drew most of a veil on itself, as Half-Life 2's engine did
    (`docs/research/water-hiding-its-floor.md`), which cured the lid and left the sea flat, with five rules
    in five files to keep in step. Then the picture was tried beside all that, and two older rules that moved
    the things themselves were left running: rocks slid over the ground. Ryan found the picture "much better"
    and had the older rules deleted, not switched off: the sway of ground, rocks and coral; the ground's
    markings swimming; the tint painted on each thing for an eye above; the veil in the fog; the surface's
    search for a coral head and its rule for a low eye. (20 November 2026.)

## The sky

17. **Clouds are real volumes, drawn slowly** [23_clouds.js]. The sky is ray-marched into three wide pictures, one
    slice per frame, and the sky blends between them as the clouds drift. The same cloud field shades the island,
    dims the sun and shows in the water.
    The stars are points, the real bright ones in their places, and the Milky Way and the moon's face are
    pictures made at start-up (20 November 2026, `ROADMAP_HISTORY.md`, "The fourth sitting"): arithmetic for every dot
    of sky gave stars that were squares and a galaxy of noise. The whole field turns about the pole with the
    day, for an island taken to lie 7 degrees north.
18. **The sunset is kept clear.** The cloud field leaves lanes towards sunset and sunrise so cloud never walls
    them off.

## The land

19. **The island's shape is one formula**, shared by shaders and program [src/shared]. Nothing may disagree about
    where the ground is.
20. **Things need real shapes.** Painted rocks, painted rubble and bushes made of leaf pictures on balls were all
    rejected on the phone. Rocks, coral and plants are built as geometry.
    What is small enough to be flat to an eye at standing height is painted all the same, and since 20
    November 2026 as pictures of the real things, not as patterns of noise: the islet's ground is coral sand
    from shore to shore, and stones, the trees' litter and creeping plants are each a picture painted once at
    start-up and laid over it (`world/ground-tiles/`). In each picture a thing carries a rank, and the ground
    shows only the things above a threshold it chooses for the spot, so one picture is a few stones on clean
    sand here and a bank of rubble there. How thickly each lies comes from the turf's broad patterns and from
    a map of what stands over the ground (`world/tree-cover-map.ts`): litter under a crown, creepers at a
    shrub's foot. Nothing painted is bigger than a hand: a husk, a cobble or a fallen frond is a shape. A
    painted stone throws a shadow behind it and catches the sun on its near edge, read from the same picture
    a shadow's length towards the sun, or it is a stain. Those amounts are named numbers, so that another
    island, larger and older, could have soil and a greener floor (Ryan expects the game to need one).
21. **Plants and rocks are instanced in map squares**, culled when out of view and swapped for simpler shapes with
    distance [24_instances.js].

## Performance

22. **Only the phone measures speed.** Tools count triangles and compare builds; they do not predict frame rate.
23. **In place:** shadows redrawn only when needed; wave mesh sectors and levels of detail; instanced squares;
    automatic quality (resolution first, then shadows) below about 28 fps; expensive features gated by wind.
24. **A proper pass is due** after the refactor, with real profiling tools.

## How the project is run from here

25. **Vite and TypeScript, built to one HTML page.** TypeScript because nearly all frame time is in shaders, which
    stay GLSL in any language, and because types catch broken references while one shared scope becomes modules.
    A CPU-heavy system could later be Rust compiled to WebAssembly without changing the rest.
26. **three.js stays at r128.** It stayed through the refactor because a newer version changes lighting and colour.
    A trial of 0.187 on 15 November 2026 found the move cheap on the desktop, but its shadows lost the graphics
    context on Ryan's phone. The cause was found on 30 November (`DEVICE_NOTES.md`, "Shadows on the Pixel 10":
    how three.js names a lamp's shadow picture to its shaders, in every version), and the island's shaders now
    name it another way: a newer three.js can be tried again when one is wanted for its own sake.
27. **Exactness is a tool, not the aim.** Through the first six steps of the refactor nothing visible changed,
    checked to the pixel against build 78's page. Since 14 November 2026 that build is a stepping stone:
    the aim is to simplify and improve on it. Every change is compared with the last merged build and shown
    before and after; a refactor is expected to show no difference, an improvement the difference it meant.
    The checks fail only on what is broken, and Ryan's merge is what accepts a change. Nothing about the
    reference is kept in the repository. (Since 25 December 2026 one page draws five views in turn, the same
    five in both builds, for a page takes longer to open than a view to draw; and all that the reference
    answers is kept on the machine until he merges: `tests/scene-page.ts`, `tests/reference-answers.ts`.)
28. **GitHub: public repository, no licence for now.** GitHub Actions builds and publishes to GitHub Pages so any
    build opens on the phone; a dev server on the home network is the faster loop at home.
29. **Reference photos stay out of the repository.** Most are other people's. `reference-photos/` is ignored by
    git so they can be dropped in locally; `LOOK.md` describes them in words.
30. **Claude Code does the work**, in cloud sessions against this repository or on Ryan's own sandboxed machine.
    Ryan reviews and merges.


31. **The plants start from realism, and realism is not a law.** Ryan, 6 December 2026: "While we want to lean
    into realism generally it does not have to be a law. We can pull vegetation from other similar biomes or
    invent our own that fits if it would be aesthetic and enhance gameplay. We should prefer/start from realism
    though." So a kind of plant is first looked for among what a central Pacific atoll really grows, and placed
    as it really stands, in belts that follow the shores (`ISLET.md`); a borrowed or invented one is taken where
    it looks better or gives the player something, and `ISLET.md` says how large a liberty it is. (The reef has
    the same rule from 16 November: "Nature is the inspiration, not the rule".)

32. **Photographs ship in the page, for what a player sees at arm's length.** Until 6 December 2026 every
    picture in the build was painted by the program. Ryan, of the plants: "closer will be what is most
    important for the ground level plants and lower canopy"; "lets try both and see what looks best ... I
    suspect we will be best served by textures". Tried on the hedge with the shape held the same, leaves cut
    from a photograph read as leaves and painted ones as drawings (`ROADMAP_HISTORY.md`, "The plants against
    photographs"). So a plant's leaves, flowers and bark may be cut from photographs
    (`tools/plant-pictures/`), kept small (20 to 90 kB each, as WebP) and packed into the one page; the page
    reads them before it builds anything (`src/world/plants/photographs.ts`), which is the one wait at
    start-up. A photograph that ships is public domain, CC0 or CC BY, never share-alike, and its author is
    named in `CREDITS.md`, which the cutting tool writes. Painting stays the rule where no such photograph
    exists and for everything seen only from afar.
33. **What is drawn far off is made from what is drawn near.** Ryan, 6 December 2026: "the transition to more
    foliage/leaves at around 3 meters is far too noticeable and jarring"; and a critic shown only pictures
    found the hedge "two different plants", clover plates far off and spoon-leaved rosettes near. So a kind
    whose leaves are drawn leaf by leaf near the eye has one builder for those leaves
    (`src/world/plants/leaf-rosettes.ts`), and what stands for them further off is drawn from that same shape
    at start-up: the same leaves laid open, on a card folded back up into a cup
    (`rosette-pictures.ts`; `cupped` in `leaf-masses.ts`). What exists only near the eye grows out of what is
    there anyway by degrees, never at once. A far shape is judged beside the near one from where it takes over
    (the bench's `hedge-far-off`).

34. **One register of what stands where, and one rule for what may stand beside what.** Ryan, 6 December
    2026: "we want to avoid different trees and shrubs clipping into each other unless it is in a way which
    looks correct"; "yes moving the plants is acceptable". Every kind once chose its spots alone. Now each
    plant asks `src/world/standing-room.ts` for room and is written down in it, the largest first, and the
    rule of what looks correct is there and nowhere else: shrubs of a hedge merge, a crown may shade what
    stands well under it, palms' fronds interlock; wood never stands through wood, nor a trunk through a
    shrub. What breaks it is counted (`tools/look/standing-count.ts`), and none is the bar.

35. **A tree's wood is one builder, and it is laid along curves.** Each tree once laid its own trunk and limbs
    as straight tubes between points, and a fresh critic found the same faults in every one: hard elbows, a
    limb wrung flat, ledges at forks, a foot like a pipe stood on the ground. So a kind says only where its
    wood runs and how thick it is (`TreeFrame`, or its own runs), and one place draws it
    (`src/world/plants/tree-frames.ts`): a curve through the points near to and straight lines from afar;
    rings carried from one to the next; a limb that begins inside the wood it leaves and sets out along it; a
    foot fluted where its roots leave it; bark that begins a way round of its own on every run. A fault found
    in one tree's wood is mended there, for all of them (7 December 2026).

36. **A crown is lit as leaves among leaves, and its picture is of leaves, not of a whorl.** What a bush wants
    was wrong for a tree, three ways, and each made a crown read as cards: its sprays were darkened towards
    their undersides (a bush is seen from above, a crown from below); a leaf turned from the sun was unlit on
    both sides (among leaves the light is scattered round it); and a spray's leaves all sprang from one
    point, so that its picture on a card was one leaf of many lobes. A tree's crown says how little of the
    darkening it takes (`darkensBelow`), takes the sun part of the way round each leaf (`inShadeOfLeaves`),
    and, where the real tree's leaves stand along a shoot, has them do so (`alongAShoot`). The plants whose
    leaves are true whorls (naupaka, the heliotrope) keep theirs (7 December 2026).

37. **Shadows are cast by each kind's simpler shape, at every distance.** A redrawing of the shadows' picture
    drew every near square of plants in its full shape, 850 thousand triangles twice a second; drawn from the
    simpler shapes it is 350, and a critic shown eight pairs unlabelled could not pick the cheaper
    (`instance-cells.ts`). The picture's dots are a hand across: no leaf's own outline was ever in it
    (7 December 2026).

38. **A bush's leaf is darker underneath; a tree's is not.** Half of what is seen of a hedge from the beach is
    the undersides of its rosettes, and lit alike from both sides they were as bright as its top: "an even
    lime". A leaf of a bush gives back seven tenths of its light from underneath
    (`undersideOfABushsLeafGives`), and from afar each hedge bush has a dark heart inside it, which is what shows
    between its rosettes (nearer, a ball behind the leaves is seen for a ball). A tree's roof is looked up into, and glows: it keeps its light
    (`lightInARoofsShade`). Measured, not judged by eye: the hedge's dots, sorted dark to light in fifths,
    against a hedge at midday beside its sand (`docs/LOOK.md`, "Leaves against photographs"; 7 December 2026).

39. **A kind's green is set from what its photographs measure, as a share of red to green, and a kind's
    picture is toned no higher than 1.** A leaf picture is toned by multiplying on a canvas, which cannot
    raise a colour: a tone above 1 did nothing, and two had been written. Where a picture wants a colour its
    photograph lacks (a leaf photographed against the sun has next to no blue), the part carries a tint over
    the plant's own colour (`tint` in `plants.ts`), and its wood's colour has that tint taken back out
    (7 December 2026).

40. **What a card shows must not stand where the thing itself is drawn.** A rosette's card bears a picture
    of its leaves and is lit as part of the bush's round; near the eye the leaves themselves are drawn over
    it, and the card showed round their edges as a line of pale dots. Near the eye the card sinks flatter
    under its leaves, by the same steps as they grow (`cupSinksUnder`). The same will hold for any other
    kind whose nearest are drawn finer over what is drawn for all of them (7 December 2026).

41. **A far shape's cards are folded, never flat.** A simpler shape drawn from 22 m is seen from beside it,
    and a flat card seen edge on is a line: a hedge of them was streaks with the sky between, and a blind
    critic picked it out. Each far card is two triangles folded along a diagonal, facing two ways
    (`addFoldedCard`); a kind whose near shape is cups draws every second of them from afar. A saving is
    judged by a build with it turned back beside the build with it, the stamp cut off and the sides
    shuffled, and where the critic can pick the cheaper the far shape is mended before the full one is drawn
    further (7 December 2026).

42. **What is flat by its nature gets a few shapes of its own round the eye.** The litter is a picture
    (`world/ground-tiles/`; decision 20 has why things want real shapes), and four critics of the ground
    called it paper. The picture stays, for
    everything beyond a few steps; within nine metres some thousands of single dead leaves, each a real
    leaf's shape from its photograph, curled and lifted, lie over it and grow in by degrees
    (`fallenLeaf`). The same is open to stones and to shells (7 December 2026).

43. **A finer shape near the eye is kept only if a fresh eye shown both picks it.** A saving is kept where a
    blind critic cannot pick the cheaper (the fourth sitting's performance passes); an addition is put to the
    same test the other way about. A fallen frond's own rib and leaflets were built three ways on 7 December
    2026 (over its sheet; in its place, forty-four leaflets a side; eighty-four fine ones), each judged by
    critics' words alone and mended on them. Then a fresh judge was shown the sheet and the last of them in
    five pairs, sides shuffled, beside photographs, and chose the sheet five times: the sheet's dense
    leaflets lying on the sand are more a frond than a sparse build with real edges. The build was taken
    out. What a build must at least match is the picture it replaces, in how full it is before how fine.
    The same day the test went the other way for the spider lily, which five rounds of critics' words had
    left "an agave": two trials, each beside the last in five shuffled pairs, were each chosen five times,
    and the judge's account of what both of a pair still shared was the brief for the next. So too the
    frond in the end: what its judges had all described was its picture, not its shape, and a dead frond's
    own picture and then a new lie were each chosen; a third trial was passed over in all five pairs, and
    there it stopped. Two things the choice does not do. It says which of two is nearer, not that either
    is near: the lily chosen twice was still the next critic's first fault. And it does not count the
    cost: what is chosen for its looks is then built as cheaply as a fresh judge cannot tell from it (the
    lily's leaf of sixteen lengths, chosen, became ten that shorten towards the tip).
44. **A leaf on the ground throws a shadow only where its edge has curled.** A shadow all along every edge of
    every thing in the litter's picture is the same grey copy beside each, which is how a sticker lies, and
    critics in three rounds said so. The ground's fine noise says where an edge has lifted
    (`LITTER_CURLS`). Shorter shadows alone did not do it, and neither did a stronger one for the lone
    stones, tried twice.
45. **A photograph with none of a colour is given it as a share of another.** A tone multiplies, and nought
    times anything is nought: the lily's leaf, photographed against the sun, has no blue. `tonedPicture`
    gives each dot at least a share of its green as blue (`plantsConfig.blueOfGreen`), set by measure
    against photographs of the whole plant.
46. **What a rule builds badly may be a scan of the real thing, cut down; and it wears a grain of the page's
    own.** Driftwood built by a rule (round wood on a curve, three stubs) was passed over for a scan of a real
    dead branch in five blind pairs of five (8 December 2026): what a broken, knotted, crooked thing is, a
    rule does not say in few numbers. A scan ships as the photographs do: public domain, CC0 or CC BY,
    credited, its source kept off the repository and fetched by its recipe (`tools/scans/`). It is cut down
    until a fresh eye cannot tell (a twelfth of its triangles here), and it is not shipped with a picture
    large enough to hold up at arm's length: a picture laid again and again by the page (bare wood's grain,
    along the limb) carries what is seen near, and the scan's own picture, small, only its patches, knots and
    broken ends. A scan is also bleached, stretched and lit by the page's numbers: it is a shape and a
    surface to start from, as a photograph is, and not a finished thing. One scan is one shape: a kind
    wants two at least, or every piece is plainly the same. And decision 43 held four times over on it
    the same night: four sets of mends made on a critic's words (warmer, softer, tapered, flattened, with
    sticks) each lost or drew its blind pairs against the scan as first bleached, and were taken out but
    for what every close pair had taken (lower in the sand, fainter cracks). A critic's list says what is
    wrong with one picture; it does not say that its opposite is better.
47. **A small plant in the open has light in its shade; a bush keeps its dark.** A bush's leaves are lit as
    parts of its mound, their backs seven tenths of their fronts: its far side and its inside are dark, as
    a hedge measured against its photograph is. A plant of a dozen leaves standing by itself on pale sand
    has no far side to hide and no shade of its own, and lit the same its leaves away from the sun were
    "black cut-outs" (the sun at noon is two fifths of the way up the southern sky: a quarter of the
    light, measured). So there are two lights for a leafy kind, and one place says which is in force:
    `leafyLookOf` (`plants.ts`) makes a kind's look from its pictures either as a bush's
    (`lightLeavesFromBothSides`) or as a plant's in the open (`lightLeavesInTheOpen`: at least a share of
    the lamp's full light, as the sand throws it back up, and the light from behind showing through), and
    a kind asks for the second by wearing its `lookInTheOpen`. The hedge's young wear it (8 December 2026:
    five blind pairs of five, after every cup lit flat from the sky had lost all five). The floor is a
    share of the lamp's light and not of the sky's, so that cloud, dusk and the moon dim it as they dim
    the sand. Whether a kind is "in the open" is the kind's to say, not a spot's: a young shrub against a
    mound's shaded side is the lighter of the two, which its judge saw.
48. **A tree's roots are ridges of its trunk's own skin.** Roots built as shapes of their own failed four
    times: laid at the model's level they stood clear of ground that fell away, pegged into a foot they
    were claws, and a palm's skirt of them was a pleated curtain twice. A trunk's skin is closed to the
    ground wherever the ground lies, so a root is a ridge of it (`flutes` in `plant-stems.ts`): the trunk
    has rings at and just under the ground where the ridges stand out by more than its own thickness, each
    ridge with a reach of its own, narrower the further it runs, turned aside as it goes, rounded at its
    end; its flanks face as flanks do (every corner had faced straight out of a round stem, and a ridge
    had no lit side and no dark one), and the nooks between ridges are dark. A stem that stands in a
    clump reaches its roots away from its neighbours. The many corners a root
    wants are in the shape for the trees at arm's length only, gathered towards each root's crest, and a
    corner faces as the skin slopes along the stem as well as round it: a root's back faces the sky (with
    three corners across it, all facing square to the stem, its flank fell into its own shadow along a
    hard edge, "a bit of a seam"). Fourteen blind rounds of five pairs settled the first of it on the
    morning of 8 December 2026, ten kept and four lost, and the four that lost were each a judge's own "too
    much" taken at its word: a heliotrope with no spread ("too much flare... photo 4 has almost none")
    lost four of five to its skirt and was "a post pushed into the sand"; a young tree's roots made fewer
    and shorter ("too much and too regular for a young tree") lost all five and were "a clubbed foot";
    lighter nooks ("black hollows... as if it stood on legs") lost all five; a grove tree with fewer
    roots, and none on its slender stems ("a slight plain swelling is truer than a set of toes"), lost
    all five and its stems were "pipes or sawn posts". What won each time was more
    shape, differently made: the heliotrope's skirt narrowed and broken into ridges, the roots' tips
    rounded. Decision 43 again: a fault names what is wrong with one picture, and the mend that takes the
    thing away is not the mend that makes it right.
49. **A colour on the wood does not hide the line where wood meets ground, but for a palm's roots.** A
    trunk, a stump or a log is a shape that goes on under the ground, and the line where the two cross
    is as sharp as a knife: every judge of the trees' feet put it first, and Ryan sent three pictures of
    it in an afternoon (8 December 2026: a palm, a heliotrope, a fallen trunk). Four ways were weighed.
    (1) *The wood takes the ground's tone in its last hand's breadth*, by its height in its own model,
    ragged by the bark's cracks. Built, and lost its blind round everywhere but on the palms: a root lies
    within that hand's breadth along all its length and was toned from end to end, dark bark does not
    show it, and under a log it is one more stripe. (2) *The same band as a picture of what is truly
    there*: kept for the palms, whose foot is a band of root stubs (`root-stubs.ts`, five pairs of five),
    because there something real replaces the bark; it does not move the line either, it takes the
    eye off it. (3) *The bark cut away along a ragged line*, to show the true ground behind: not built.
    The cut is made in the wood's own model, and on ground that falls away a trunk would stand on air.
    (4) *The ground itself heaped against the wood*: not built. It is what the photographs show (sand
    banked on bark, litter in the nooks of roots, a log half sunk), and it needs either the ground's
    shader on a shape placed by the hundred, which is at the phone's thirteen pictures, or the ground's
    own triangles raised at each foot. This is the one that would answer the heliotrope and the log, and
    it is a change to how the ground is drawn: to be agreed before it is begun.
50. **The grass's blades wear scans of real blades, which say what a dot is made of and not its colour;
    the nearest tussocks stand as their blades alone; and a tuft's card is a picture of its own tussock.**
    The grass was painted: a hundred slivers fanned from one foot on a card, and for the nearest tufts a
    hundred spikes of one colour each. Two judges had listed the same faults on 8 December 2026 ("a neat
    starburst of straight clean spikes"), and Ryan asked the same day for the free assets of the study to
    be used "to iterate and improve on our existing, more informed". Poly Haven's grass (CC0) holds what
    no rule of ours drew: eight real blades scanned flat, with veins, spots and dried, curled tips. It is
    a meadow grass and not ours, so the sheet cut from it (`tools/plant-pictures`, `grass-blades`) keeps
    no colour: a dot's green says how far it is living or dead, and its red how light it is beside its
    kind, and the page gives the living one grass's green and the dead its straw (`grass-blades.ts`). So
    the colours measured for each grass are kept, and one scan serves three grasses. A card is a flat
    picture, "five or six thick fuzzy arms" from above and "a blur" at arm's length whatever is on it:
    so, against what `near-instances.ts` says of every other kind (what is drawn everywhere goes on
    being drawn under the finer shape), **a tuft's cards give way near the eye** to a dense tussock of
    blades drawn for the few nearest (five blind pairs of five). And **the card's picture is drawn from
    that tussock itself**. The cards first wore real tufts of the meadow grass, scanned side on, which
    took four blind pairs of five as stills; and then, with the near tussocks ours, a full pale fuzzy
    mound shrank away at five paces and a flat, darker, sparse starburst stood in its place: "the
    transitions on the grass are far too obvious and jarring" (Ryan, the same evening; three judges had
    written "near and far are two different plants" and it was shipped all the same). **What is drawn far
    off is made from what is drawn near, not beside it**: then they cannot be two plants. A walk up to
    the thing, a picture every half metre (`tools/look/walk-up.ts`), shows it where five pairs of stills
    at chosen distances did not. "Better though could still be improved" (Ryan, 21 December 2026), and
    measured, three things still changed: every one of three crossed cards bore the whole tussock, so a
    tuft was drawn three times over and 30 levels darker than its blades; two of the three showed
    blades that stood nowhere near; and the blades *grew* out of the ground while the cards *sank* into
    it, which is what the eye caught. So now **each blade is on one card**, the one it runs nearest to
    (three upright and one lying, for the blades that lie out: `createTussocksCards`,
    `drawTussockOnCards`), and all a tuft's cards together are its tussock once over, each blade within
    a few fingers of where it is; and the two forms **change places dot by dot between seven metres and
    three, neither changing size** (`changingPlacesNear` in `dissolving.ts`). What one tussock lays on
    the picture, step by step of a walk up to it with its distance taken out, changes half as much from
    step to step as it did, and no longer goes down and up again. What the near tussocks cost is triangles (a pool of 18 to 40
    of two to four thousand each), which the phone has shown it has to spare where it has not the dots
    (`docs/DEVICE_NOTES.md`). A cut-out picture of things a dot or two wide is sent to the graphics card
    as dots with its clear ones coloured (`keepCoverageFarOff`'s `colouredToItsEdges`): a canvas keeps
    no colour where it is clear, and every blade had a black rim.
51. **What is drawn by the hundred is drawn with nothing to spare: corners shared, cards cut to their leaves,
    small squares, and of the nearest things only those in view.** The phone read 33 frames a second in the
    island's middle and 45 in the water (Ryan, 21 December 2026: "changes that would not affect visuals
    much or ideally performance optimizations that improve visuals"). Counted, a frame was spending most
    of what it spent on nothing. (1) *Corners.* Every shape was loose triangles, each corner given to
    every triangle that met there: 2,459 thousand corners at the hedge where 1,194 thousand were
    different. A phone's card writes each corner it works out to memory and reads it back. They are
    shared now where a shape is handed to be drawn in squares or pools (`src/world/shared-corners.ts`),
    only corners alike to the last bit: no picture changes. (2) *Cards.* A sprig's card was its picture's
    whole square, and a fifth of that is leaf: at the hedge every dot of the screen was worked out 13.7
    times over, 11.4 of them for the hedge's cards. Each is cut to an outline found from the leaves
    themselves (`src/world/plants/sprig-outlines.ts`), of eight corners for the hedge and of four, which
    costs no triangle, for the trees and from afar: 8.1 times over. The plants are still placed by the
    whole square (`extent` in `plant-shape.ts`): measured by the cut cards, two hundred more found room
    and the island was planted afresh. (3) *Squares.* A square is drawn with its full shape while any of
    it is near enough, so its side is how much further off than meant the full shape goes on: 32 m, for a
    lily's shape meant for within 14. They are 14 m, 16 for palms and coral. (4) *The nearest things* are
    chosen all round the eye, and an upright phone sees forty degrees: only those in view are handed over
    (`TO_SPARE` in `near-instances.ts`), a sixth of the frame in the hedge and the grove. (5) *Small
    things:* the law of refraction was worked out for every corner drawn onto the screen and multiplied
    by nought (`water-as-fog.ts`); every reef fish within 70 m was drawn twice from the middle of the
    land; twigs under a shrub's roof of leaves had two pieces for a bow that nobody sees. Together the
    corners are down by 52 to 73 in the hundred at six spots and the triangles by 16 to 41, and a fresh
    judge of five shuffled pairs saw no difference in any. More squares are more objects, and three.js
    works out afresh at every frame where each one is: the program took a third longer until the squares,
    which never move, were left out of that (`squares` in `instance-cells.ts`), and takes now what it did.
52. **Corals are built from two things, branches and moulded balls, by one builder** (22 December 2026;
    `src/world/reef/coral-mesh.ts`). They had been faceted balls, discs on posts and hollow domes of spikes,
    all one olive, each kind put together in its own way. Now a branch has any number of stops, and a ball is
    moulded by a rule and painted as it is moulded, so that a crease is dark because it is deep. A head, a
    boulder and a cushion have three shapes by distance and the rest two, all grown from one stream of chance:
    near and far are the same coral. They stand in stands of one kind and one colour, as real reefs have them,
    down the slopes that were bare rock. Under water the land's still things are left out of the picture: they
    were 40 in the hundred of the triangles there, all behind the underside of the sea.
53. **The clouds' flat bases, lumps and horizon row are in the field, not painted on** (22 December 2026;
    `src/sky/cloud-field.glsl`, and `cloud-field.ts`, its other copy). Columns that a flat base cuts across,
    where a cloud had been the middle of a lump hanging anywhere in the layer. The creases between the lumps
    lose light by a share of their own: the walk towards the sun is too coarse to find them, and they are what
    makes a cauliflower of it. A row of small cumulus stands along the horizon even when it is clear overhead,
    broken but all the way round. At sunset the light that bounces about inside a cloud is nearly all taken
    away, so that its body is slate and only its edges burn.
54. **The far shore is planted by its own rule, thicker the further from home** (22 December 2026; `away` in
    `src/world/plants/palms-config.ts`). A real motu across a lagoon is a wall of crowns, and ours was palms one
    by one with sky between. The added palms, and the fronds added to every palm, draw from streams of their
    own: drawn from the palms' stream they made every palm lean another way.
55. **A bush far off is a heap of leaves drawn on a mound, in squares** (22 December 2026;
    `src/world/plants/far-shapes.ts`). Clumps three quarters of a metre across left it a smooth green ball, since
    many a bush is only twice that; a quarter of a metre, with strong lights and darks and a ragged outline,
    matches the real bush it stands for. Stills of the bushes alone hid the fault, and a walk up to one showed
    it. The mounds are in squares so that those behind the eye are left out, which needs `frustumCulled = true`:
    three.js turns that off for every `InstancedMesh`.
56. **The shore's rocks wear a scan of old coral rock, and go down into the sand** (22 December 2026;
    `src/world/rocks/`; Poly Haven's, CC0). The scan is laid on from three sides at two sizes, its relief lit by the
    sun; the finer is strong in some places and gone in others, or the rock looks like bark. Below its widest
    line a boulder goes straight down, and the sand is shaded round its foot: a rounded underside made it stand
    on the beach like a tooth.
57. **A shadow is read before a surface is coloured, not after** (22 December 2026;
    `src/shaders/sunlight-under-water.ts`). Each colouring shader sets `outOfShadow` and lights its own relief by
    it, and three.js's light uses the same number, so the shadows' picture is still read once. Before, bits of
    leaf and stone were lit as though the sun reached them in the shade too, and lay there like spots of oil.
58. **Squares stand in blocks, and a block out of reach is passed over whole** (22 December 2026;
    `src/world/instance-cells.ts`). three.js goes through every object in the scene at every drawing, seen or not.
    The new corals took the scene from 8,100 objects to 15,600, and the program's time for a frame rose by about
    an eighth. Squares alike in reach are gathered in blocks 64 m wide, hidden together: the time is back where
    the session began (1.18, 1.38 and 1.25 ms at three spots, for 1.18, 1.32 and 1.24).
59. **A palm frond's strip is cut to the outline its leaflets are painted to** (22 December 2026;
    `frondReachesOut` in `src/world/plants/palm-pictures.ts`). Three quarters of the strip was empty, and an empty
    dot is paid for as a full one. The outline is worked out from the painter's own rule, so that it follows if the
    leaflets change.
60. **A hollow in the sand is a flat floor, a crisp wall and a lump of pushed-up sand, not a soft bowl** (22
    December 2026; `dimples` in `src/world/terrain-declarations.glsl`). Measured in a photograph of trodden coral
    sand, 3 in the hundred of the dots are half as light as the sand and 6 more two thirds, all in narrow
    crescents, and the shade is a little warmer than the sand. Ours were ovals darkest in the middle, and bluer: a
    beach of grey smudges. The edge is broken by noise and the wall stands on one side only; with an even rim they
    were craters. Beyond 7 to 30 m, where a wall is no wider than a dot, they turn into the soft bowl again.
61. **The crabs share the corals' builder** (22 December 2026; `src/world/moulded-mesh.ts`, out of
    `coral-mesh.ts`, which keeps what only a coral has). The crab had been a ball 24 cm wide with sticks beside it;
    it is the beaches' horned ghost crab now, at its own size (`src/life/crabs/crab-shape.ts`).
62. **A leaf's edge covers part of a dot** (22 December 2026; `src/world/plants/smooth-edges.ts`). A leaf is cut out of
    its picture, and was cut all or nothing: every leaf's outline was a staircase, and a palm at thirty paces had fronds
    like saws, which judge after judge named first. The screen has four samples to a dot, but smooths only triangles'
    edges. Now the edge is handed to the graphics card as how much of the dot it covers (`alphaToCoverage`), its opacity
    stretched so that it goes from nothing to all over one dot; three.js 0.128 can ask the card for this, but its shader
    throws every dot under the cutoff away first, so its cut is replaced (`teachSmoothEdges`). The picture of what is
    under the sea has one sample to a dot and is cut as before. On this machine's card a frame costs 5 in the hundred more at
    the middle one of fourteen spots, from nothing to 33. A judge of four pairs of stills hardly saw it (the new slightly
    in two, the old very slightly in one, one tie); what it mends is seen as the eye moves. Turning it a third of a dot at a
    time, the dots among the leaves that jump fall from 2.2 in the hundred to 0.7 and from 1.1 to 0.4 on a desktop, and
    from 0.4 to under 0.1 on a phone's screen. **A phone starts with the old cut** (`HARD_LEAF_EDGES_FROM` in `main.ts`):
    neither its cost nor its look has been seen there, and the panel's `hard leaf edges`, pressed off, shows both. A new
    cut-out material wants `smoothEdged` round it.
63. **Leaflets drawn narrower and hanging further were tried and taken out** (22 December 2026). A judge had called a far
    palm's frond a broad blade with even teeth, so the leaflets painted in its picture were made narrower (7.2 for 8.4)
    and less even, and its two halves hung further from the midrib. A fresh judge picked the old fronds in three of four
    pairs, once clearly: from afar the crowns went thin, ragged and wispy. The new ones won only from underneath, slightly.
    Wider leaflets with half the droop (9.6) could hardly be told from what stands. What the judges ask for next is more
    fronds at every angle about the crown's heart, and leaflets that split and twist, which is a matter of shape and not
    of these numbers.
64. **The far sea is a disc** (22 December 2026; `farSea` in `src/sea/water-config.ts`). It was a square 6.5 km a side
    that follows the player, and from 40 m up and higher its corner stood in the horizon. The disc reaches 6.8 km, just
    short of where the camera stops seeing.
65. **A palm's crown is dark at its heart, and its trunk ends in a knot of nuts and old frond stubs** (22 December 2026;
    `heart` in `palm-fronds-config.ts`, `coconuts` and `oldFrondStubs` in `palms-config.ts`, `src/world/plants/crown-knot.ts`). Judge after
    judge called the crowns too olive. Measured, their green was right (1.06 to 1.21 of green to red; nine photographs
    0.99 to 1.30) and their depth was not: a crown's darkest third was 0.46 as light as its lightest, where the
    photographs have 0.36. Only the sun's shadows darkened it, so the sky lit its heart as fully as its tips. A frond is
    now shaded towards its foot, at its corners, for nothing (0.39). A judge picked it in five of six pairs, each
    slightly, and lost the view from underneath by the nuts: three to a palm, 42 cm across. Darkening them made the
    trunk "run bare into the fronds, like a pole"; what was wrong was the nuts. They hang in three bunches of a real
    nut's size now, over the stubs of fallen fronds (from afar a bunch is one lump). A judge picked that in three of five
    pairs, two of them clearly, with one tie and one slightly against; one nut fewer to a bunch and fewer corners came
    after, and were not judged. It is paid for in part by the fronds a thin crown has lost, which had been drawn at no size.
66. **The trees' crowns have hollows** (22 December 2026; `hollows` in `src/world/plants/leaf-masses.ts`, `HOLLOWS` in
    `rosette-tree.ts`). A crown of Cordia or heliotrope was one smooth ball, "a topiary globe": its darkest third 0.46 and
    0.39 as light as its lightest, where three photographs of shore trees have 0.31, 0.32 and 0.46. A slow pattern over the
    ball draws some of its sprays inwards and darkens them, so that it is clumps with dark between; it costs nothing to
    draw. A judge picked it in five of five pairs, three clearly. The grove's tall trees are left as they were: hollows
    went black in their shade. A plant's room is still measured as if there were none (`centreWithoutHollows`): measured
    with them, three plants fewer found room, others moved, and the clearing cost 4 in the hundred more. *What the judge
    still asks for:* sprays that hang at different depths with twigs and sky between, fewer leaves alike.
67. **The white patch in a leaf's picture is in its top left corner** (22 December 2026; `withPlainPatch` in
    `leaf-rosettes.ts`). Flowers and twigs take their colour from it. In the bottom right corner it covered the tip of
    Cordia's leaf, and near the eye every leaf of the kind ended in white. A new leaf's picture must leave that corner free.
68. **A coral stands by its whole foot** (22 December 2026; `src/world/reef/reef-footing.ts`,
    `src/world/height-over-triangles.ts`). Ryan's screenshots showed corals hanging off the edges of things, hollow
    underneath: a coral has no triangles under it, and 4,618 of 34,000 had part of their open edge in the water by
    more than 15 cm. Two causes. The corals on a head's rim leaned the wrong way, in towards its middle, and lifted
    their outer edge (a sign in `reef.ts`, as old as the lean); and everywhere else a coral stood level on the height
    under its middle, however the floor fell away beside it. Now each looks at twelve places round its foot, leans with
    what is under them (as far as its kind does: a mound grows out from a wall, a table stays level), goes down until
    no part of its foot hangs, and where that is not enough stands a little further in and a little smaller; some
    thirty find no place and are left out. What it stands on is the triangles that are drawn, of the ground and of the
    head: against the ground's formula, or a grid of its heights, two hundred still hung on the northern walls. A
    table's stalk goes on down below its foot, as a head's skirt does. `tools/look/coral-feet.ts` counts what hangs:
    none by more than 15 cm is the bar.
69. **Along the crest the breaker's mesh is the sea** (22 December 2026; `breaker.ts`, `crest-place.glsl`). It had been
    drawn over the sea and hidden in it but where a wave's front stood out, twice (depth first, then colour), and the
    two surfaces showed through each other: a flat blue blade as a wave stood up, a hard line behind it, grey stripes in
    the white water. Now the sea leaves out a strip 9 m ahead of the crest and 11 m behind it, and the breaker's mesh
    draws all of that strip, once. Off the wave's front it is the wave model's own surface, so that at its edges the two
    are one. The price: a gap in this mesh shows the reef through the wave, so nothing of it
    is torn (its spray is what is ragged). Where the two overlap the sea counts as further off in depth alone: lowered in
    truth, it opened a crack for an eye from the side.
70. **White water stands out and is lit by one picture of its billows** (22 December 2026; `billows-picture.ts`,
    `billows.glsl`). The mesh stood out by one noise and was shaded by another, the lace of the foam among them, and a
    judge saw "a net printed on a wall". Now both read the same heap of round puffs, in three sizes with creases between,
    at the same place. The mesh follows only the two larger sizes, so near the eye its columns are 0.4 m apart; at 0.8 the
    puffs were peaks with straight sides. *Tried and taken back:* towers twice the wave's height looked like snowy hills
    (the spray gives the height); deep creases and a grey shade looked like limestone.
    With this picture the water's shader reads 13, all the phone allows: the next one must take another's place.
71. **The foam lying on the sea is a picture that goes on** (22 December 2026; `foam-picture.ts`; Ryan: "foam that
    remembers sounds great, lets try"). It was a formula of the time since a wave went by, so that foam came and went
    with the wave and could not be left behind. Now each frame's picture is made from the last one's: foam is added where
    the wave model says water is breaking, and what lies there thins. It covers a strip along the ocean's side, in half
    floats, with the old formula where a card cannot draw into those. A test's still has no history, so a wave is filmed
    from a few seconds before. The panel's `foam stands still` stops it, to read its cost.
72. **The groundswell is not the wind's** (22 December 2026; `sea-state.ts`; Ryan: "windswell is seperate from
    groundswell and at most breaks groundswell is what matters most"). One strength for both had the reef go quiet with
    the wind, where the surf of a calm day is often the biggest.
73. **The ripples on a wave go with its water** (22 December 2026; `breaker-shapes.ts`, `vWaterCarried`; Ryan: "instead of
    up over and behind the surface travels up forward and then down to crash"). A swell passes under the water and leaves
    it behind, so ripples are read by their place on the sea. On a wave that breaks that is wrong: its water climbs the
    face slower and slower, stops against the crest and goes out with the lip. So the picture of the cross-sections also
    holds, for every place and stage, how far the wave has carried its water. It costs one number for each corner.
    *Tried before it:* read by the place along the cross-section, the ripples boiled; by where the water lay at rest, they
    were drawn out sixfold, to the texture's own dots; by their place on the sea, they ran up an upright face nearly
    twice as fast as the wave goes and out over its top.
74. **Spray is a cloud of puffs that were worked out as things with depth** (22 December 2026; `surf-cloud.vert.glsl`,
    `surf-puffs.ts`, `tools/spray-pictures/bake-puffs.ts`; Ryan: "too much like styrofoam"). However its surface was
    shaded, white water drawn as a mesh was a solid with an edge: moulded, then marble. Footage has no surface there at
    all, but a cloud: bright along its top, blue-grey below, nearly nothing inside to look at. So the mesh is now the low
    core of it, and soft puffs that face the eye give it its height and its edge. A pattern torn out of a round ball
    drew leaves with veins; what made it spray was a picture of eight puffs, each followed through in depth beforehand
    with the light followed out of it again (60 KB): how deep it is, and what light it has from above, the right and
    the left. Every puff is placed by the wave model alone and nothing is kept from frame to frame, so the cloud goes
    with any wave of any size, and stops when the clock does. It costs at most 4 in the hundred of a frame on the desktop's card, at the moment
    there is most of it.
75. **The white climbs the wave's front from where the lip lands** (22 December 2026; `whiteHasClimbed` in
    `breaker-front.glsl`). The mesh and the cloud turned white from foot to crest within two tenths of a second, and in
    motion the wave blew up. In the footage, seen along a peeling wave, the lip goes on falling as a curtain above the
    cloud for most of a second. One rule for both. The curtain is threads of white with clear water between them, read
    twice, fine and broad, leaning across each other: running side by side they were a fence. *Tried and taken out:*
    tearing the lip's edge into teeth, which were bites when large and stitches when small.
76. **A wave breaks at the reef's points first and runs along it** (22 December 2026). The reef's points and bays hold
    parts of a crest back by up to 2.4 s, and the break peels along between them. A third of the reef off home closed out
    at once before. *Tried first:* slowing the swell over the shallows by its true speed, which bent whole crests out of
    line far out and gave no more of a peel. The wind and the swell's period shape the lip: held up and thrown out by an
    offshore wind, lower and whiter in an onshore one, further out by a long swell than a short.
77. **The crest is followed direction by direction, all round the atoll** (22 December 2026). It was followed over one
    arc, off home. Where a wave can be followed is now a channel of the sea floor's picture, so a swell from the west or
    north breaks wherever the reef lets it, with nothing written for that side.
78. **One rule draws all white water: the heap a landed lip throws up and the bore it runs on as** (22 December 2026;
    `water.frag.glsl`, `heaped` and `boreWhite`). Both meshes draw it, measured square to the crest, so no cut shows where
    one hands over to the other. A bore is shaped dot by dot, by how far each dot lies behind its crest: a mesh fine
    enough would cost ten times the corners. It is born as a line and spreads; born at its full width, it was a sausage.
    Two bores side by side make the metres behind the crest leap within one triangle: there it is white only where both
    are, and not at all where the triangle runs a wide gap.
79. **Froth is knobs, large billows are folded noise** (22 December 2026; `billows-picture.ts`). All folded noise,
    its small creases were long unbroken lines: combed hair, in the hollows of a heap and on a lip. All knobs, it was
    styrofoam, Ryan's word for the first of them.
80. **The falling lip is a sheet drawn out in strands** (22 December 2026; `LIP_*` in `water.frag.glsl`). Four ways were
    tried. Veils of white on clear water were strokes of a brush; threads side by side were a fence; lumps of the
    billows' picture were plaster. What reads as falling water is long strands down the whole of the fall, uneven, with
    lumps among them and clear water in the gashes. Its edge is loose froth as it leaves the crest (the cloud's puffs,
    which have nothing to do before the lip lands) and, as the sheet is drawn out, one bright ragged line of the sheet's
    own that runs up into it. Froth all the way down was popcorn; the line from the start was white tape. As the hollow
    closes, the lip's underside comes out through the sheet, and is drawn as the sheet there: clear, it was a green flap.
81. **Spray ends in drops, never in haze** (22 December 2026; `SPECK*` in `surf-cloud.frag.glsl`). Where a puff is thin
    it is specks, a set number of the screen's dots across whatever the distance, and no larger than a centimetre close
    to. They are over the cloud's top, all along the lip's edge, and at the cloud's foot, where they are in the light:
    there the wave had stood on a ruled line, over a smooth blue belt. *Tried for the foot and taken out:* a few puffs of
    their own along it (cotton wool); drops drawn on the water before it (scraps of paper); drops laid one to a square
    (their grid showed). Between a puff's size and a drop's it has clots and hollows, from the billows' picture: without
    them it was speckled fog. The mist that `spray-bursts.ts` drew over the break is gone; the cloud owns it.
    Loose drops are thrown just clear of the cloud, many fine and a few coarse: faster and all of a size, they hung in
    the empty sky like snow.
82. **The still water before a wave shows the wave** (22 December 2026; `MIRRORED_*` in `water.frag.glsl`). Worked out,
    not read from a picture, and only where it could be seen: the shader already reads its 13 pictures.
83. **Water mirrors the clouds run together** (22 December 2026). The sky's picture is read from its softer copies, by how
    far one dot and its ripples sweep the mirror. Read sharp, every ripple drew each cloud's outline small: hairlines on a
    wave's face and wood's grain on calm water, which flashed as they moved. They were probably part of the "flickering
    in the reflections" Ryan saw.
84. **White water runs on where the reef deepens** (22 December 2026; `depthWhiteFeels` in `wave-shape.glsl`). It was
    judged by the depth at the very spot, and a wall of it was gone a stride behind the reef's crest. It feels part of
    the depth 12 m further out as well. *Tried:* 18 m, which kept it white all across the flat and left gaps in it.
85. **A sheet of foam is milky, and only what stands is white** (22 December 2026; `FLAT_FOAM`). As white as each other,
    the wave and what it left behind were one shapeless band from above.
86. **The hollow under a falling lip is in its shade** (22 December 2026; `UNDER_LIP_DARK`). Without it the lip hung over
    nothing; in the footage the hollow is the darkest water there is. *Tried and taken out, the same hour:* keeping the
    crest's back clear until the white had climbed to it. In a still it was better than a white band over a green front;
    moving, the white swept in from behind over a muddy patch.
87. **White water is pale all through, and its large forms are whole bursts in light and shade** (22 December 2026;
    `BURSTS_*` in `surf-cloud.vert.glsl`, `white-water-light.glsl`). It was one even mottling of blue-grey, like wool. In a
    photograph of near white water its middle tone is (211, 221, 230) and the lightest tenth only ten steps lighter; ours
    is (209, 225, 238) and eleven, from fifteen. *Tried:* turquoise in the shade, which looked right to the eye and
    measured wrong; and fainter clots alone, which were fog.
88. **The falling sheet is threads, pale where it is thick** (22 December 2026; `LIP_FINE_LIT`, `LIP_SHEET_PALE` in
    `water.frag.glsl`). It was a flat mint with dark dabs, by a fresh helper's word. The fine threads were already read
    for its grooves and its tears; now they are its light and shade too, and its white is nearly as opaque as white
    water's, with the sea's turquoise only between the threads. No single frame jumps for it. Its white then began as a
    row of blunt teeth at one height; now each thread begins at its own height and curls over the bend in one piece
    (`LIP_LONG_*`, `LIP_TOP_*`). *Tried:* the fine threads there, which the bend foreshortens to grains of rice; the broad
    strands, which were even fingers; and one set of long threads, which was a comb. It is two that do not keep step.
89. **The sea is ruffled by a picture of the waves a wind raises** (23 December 2026; `ripples-picture.ts`). The ripples
    were the detail texture's: a few round humps, soft, all of a size. They are now several hundred trains of waves of
    every length, running within a fan about the wind, their crests drawn together and their troughs broad, read at four
    sizes from a hand's breadth to fifty metres, each running at about its own pace. It takes the place of the picture of
    when each wave breaks among the 13 the shader may read. The breaking wave's face has its ripples from it too.
90. **The floor is bent by the broad ripples and hardly by the fine** (23 December 2026; `BROAD_RIPPLES_BEND`,
    `FINE_RIPPLES_BEND`). With real ripples bending it in full, the lagoon's floor shook. How much a picture stirs from
    frame to frame was then measured in real footage as well: water over a reef changes twice as much as ours does now.
91. **Near white horses break on the ripples' own crests** (23 December 2026; `WHITECAPS_*`). They were a pattern laid on
    the sea, flat ribbons with dark edges. One now stands where the long and the middling ripples are high together, and
    leaves its foam behind it. Beyond 60 to 160 m they are still the crests that stand up (13).
92. **What is mirrored whole is mirrored by the broad ripples alone** (23 December 2026): the clouds (83), and now the
    breaking wave (82). Each small ripple that met the wave's dark face was one dark dot, and the pale reef before a wave
    was peppered. *Two causes were named first from reading, and were wrong there* (ripples turned away from the eye;
    ripples on level water that mirror the sea itself): drawing the mirror's colour by itself showed the wave in it at
    once. Both mends are kept, for out at sea they are what makes the far ripples lines and not dots (`EDGE_ON`).
93. **The water's shader reads a pattern only where it shows** (23 December 2026). About a dozen of its 26 readings are of
    foam, a steep face or the lip, and are made in a branch, each told how fast its place changes from dot to dot
    (`detailAt`: a reading in a branch cannot work that out by itself). Water deeper than 25 m does not look at the floor
    (`NOTHING_SHOWS_FROM`). And a corner of the sea looks the shore up once and not three times (`shoreFurtherOut`).
94. **A puff of white water is wide along its crest, not across the screen** (23 December 2026; `surf-cloud.vert.glsl`).
    It was drawn out level whichever way the crest ran: a low bore that came towards the eye, or was seen from above, was
    combed across with long white strokes, the "stretched white faces" Ryan saw. Two more causes of the same complaint
    were found by filming a roller from above until it died. The water's shader draws a dying bore in to a line and then
    not at all, while the puffs only thinned: rows of pale bars were left hanging over clear water. They now stand on white
    water alone (`ROLLERS_STAND_ON_WHITE`). And the roller's edge was a row of teeth, for froth under a metre wide pushed
    it in and out by up to two metres: a lump now bulges by its own size (`BORE_FROTH_BULGES`).
95. **The far sea's edge lies under the wave mesh by dots, not only by metres** (23 December 2026; `LAST_ROWS_COVERED`).
    A dot whose neighbour is thrown away cannot tell how fast anything changes from dot to dot, so the far sea's last row
    before the hole cut for the wave mesh read every picture wrongly: a broken dark and white line under the horizon, all
    round the island. Four metres of overlap cover that row from high up, but from the beach one dot is a hundred metres.
96. **Most sparkles are faint and few are white, and the far sea keeps its dark dashes** (23 December 2026). A blind judge
    picked the new water over the old in all eight pairs, and named these two as its worst faults: sparkles all as bright
    as each other were chips of paper (`SPARKLE_FROM_FAINT_TO_FULL`), and the ruffle ended at a line some 200 m out. Far
    off a long wave carries the short ones that are too fine to draw there, steeper on its front than on its back, and the
    eye takes them for the long one's own steepness: so it is drawn steeper with distance (`LONG_RIPPLES_SHOW`).
    From the air the glitter then lay as evenly as stars, for it went by ripples finer than a dot; beyond some twenty
    metres it goes by the waves those ride on, and gathers in drifts on the sides that lean to the sun
    (`GLITTER_GATHERS`; near the eye it still goes by each ripple that is drawn, or a wader has no glitter at all).
97. **Seen from above the reef is one cover, and its corals afar are few shapes shared** (23 December 2026;
    `coral-cover.ts`, `coral-from-afar.ts`). Corals stood in discs, each of one kind and one size: from the air, heaps of
    round pebbles on bare floor. Three patterns now say how thickly coral grows, which kinds do best where and which tint
    of each; the largest are laid first, then the small ones between. Far off, all mounds are one clump of three domes: a
    square of twelve metres is four draws and not fifteen. Most of what was drawn looking out at the wave was coral in the
    under-water picture, and that view now has about two fifths fewer triangles.
98. **A bed of turtle grass is one function, and its leaves stand where the ground shows it** (23 December 2026;
    `grass-beds.ts`). How thick a bed is goes into the reef map's alpha below its middle (above it, the coral's tone). The
    map's dots are 0.6 m across, and a bed drawn straight from them had ruled sides: both the ground and the leaves read it
    astray by the noise. *Those lines stand twice*, in `ground-colour/grass-bed.glsl` and in `grass-beds.ts`: change them together.
99. **A tree across the water is made of its own leaves** (23 December 2026; `fromAfar` in `leaf-masses.ts`). From 62 m a
    crown is pairs of its own sprigs at nearly life size, where it was blotches; it costs less than what it replaces,
    because a trunk that far has five sides. Balls in place of the crown's inner shell, and sprigs drawn larger, were tried
    and dropped. A palm's leaves are each a golden angle round from the next older, as a coconut's are: wound evenly, all
    six of a tier stood in two opposite directions, a pair of wings.
100. **The dark where a thing touches the ground is its own mesh of cards** (23 December 2026;
    `src/world/touch-shades/`). Each model is asked how much of the sky it hides from the ground round it, once, at
    start-up; every nut, log, stump and trunk has a card of that cut from the ground's own triangles, and all of them are
    one draw. The tree-cover map's dots, two fifths of a metre across, are too coarse for it and no longer try. *A card in
    one flat piece must lie close to a hollow as well as clear of a ridge* (`CLEAR_AT_MOST`): over a dip it floated a hand
    above the ground and was a black band on the bark. Under the trees it has half its strength.
101. **What dry land alone needs is not worked out for the sea's picture** (23 December 2026; `INTO_SEA_PICTURE`). The
    floor's tiles have a second material without it: 3 to 5 in a hundred of a frame where the floor fills the view, and
    nothing to be seen.
102. **A formula both the shader and the program need may skip what is multiplied by nought** (23 December 2026; `hgt` in
    `island.glsl`). The program asks for the ground's height some two million times as the page starts, and at every spot
    it worked out the lagoon under the ocean and the reef under the woods. The new corals and sea plants had made the start
    2.8 s longer on this machine; with the parts skipped where they count for nothing, and a coral's or a leaf's own
    pattern asked before the ground's height, it is half a second, and every one of 180,300 placed things stands where it
    stood. *A new kind that is scattered asks its cheapest question first.*
103. **Each swell tells of its own broken wave, and a dot of the sea chooses between the two** (23 December 2026;
    `vMainBore` and `vOtherBore`). Ryan's screenshot had sharp white shards between two rollers. A corner of the mesh was
    told of one broken wave alone, whichever was the whiter there, and how many metres behind its crest it lay; a triangle
    between two waves had one's metres at this corner and the other's at that, passed on the way through a crest that was
    not there, and was white. A guard had caught the triangles whose metres changed fastest (1a02487), and let the slower
    ones by. *What a triangle spreads between its corners must be the same thing at each corner.* With both told of,
    nothing leaps, the guard is gone, and where two rollers cross each runs on whole. It was found by painting every white
    dot whose metres ran backwards and counting them over thirty moments at three winds: at the usual wind, from the poses
    tried first, there was nothing to see.
104. **The ripples change as they go, and do not slide** (23 December 2026; `ripples-picture.ts`, `ripplesAt`). Ryan: the
    surface looked as if it flowed "in one direction, more like a river". Each of the four readings of the ripples' picture
    was slid along whole, at up to two metres a second, and all four within thirty degrees of the wind. The picture now
    holds the sea twice, as it is and a quarter of a wave later, and any moment is so much of each: every train of waves in
    it runs its own way at the pace of its length, and nothing slides but by a few centimetres a second, the wind's drag.
    The four readings point up to sixty degrees to either side of the wind, and over the reef the ripples ride on the water
    that each swell carries in and lets back, by the foam's picture. *A slice through time shows a river*: one row of a
    film's picture, frame under frame, was all parallel slants, and now they cross and fade. The picture lost its blotches
    and heights to make room; the detail texture gives the first, and the second is the slope a quarter of a wave on.
    The blotches that put the ripples out of step must be far wider than the ripples, or they run along the blotches' edges
    in dark squiggles.
105. **The water's colour is light, and not a paint** (23 December 2026; `waterBodyColour` in `water-veil.glsl`). Ryan: "as
    if our water is blue paint or dyed fluid". The colour was a ramp, aqua to turquoise to a blue with no red in it, and a
    wave's face was lit from behind through as much as three metres of water, as nothing is. Now what the deep sends back
    and what the floor sends back are added as light, the floor's less what the water took from it on the way down and up,
    red first. A wave's face gets little of the floor's light, and a little of every colour from what hangs in it; light
    comes through it from behind only where it is thin, at the lip and just under the crest. Measured (OKLCH): the face had
    a chroma of 0.094 and has 0.077, where footage has 0.03 to 0.05 and photographs of clearer water 0.08 to 0.09; the
    churned shallows behind it went from hue 190, a green, to 202, where photographs of shallows have 210. The lagoon and
    the open sea, which the photographs had already set, are nearly as they were.
106. **The breaking wave's strip is thinned in its middle, and never at its two ends** (23 December 2026; `ROWS_ENDS_WHOLE`
    in `breaker-config.ts`). A card colours at least four dots for each triangle, and the strip had 46 thousand near the break, most
    under a dot across: it covered a twenty-fifth of the picture and cost half as much as all the rest of the sea. Beyond 20 m two rows
    in three are gone from the face and the lip, and nobody sees it. *Two coarser cuts were picked out by fresh helpers.* Thinned evenly,
    a roller far off lost its lobes; with the rows named by where the wave's shape turns, white dashes stood before its foot. Thinning
    one part of the strip at a time showed which rows count, and it was not the lip's but those ahead of the foot and behind the top.
    The spray's cloud was cut by the same levels and now has its own.
107. **What is hidden is not worked out, but only where it is sure to be hidden** (23 December 2026; `isAllWhite` in
    `water.frag.glsl`). Where white water is solid, the mirror, the glints and the picture of the floor are skipped. Asked first
    of the white mass alone, it skipped them at dots on the mass's edge that no foam covered yet, and a flat teal fringe
    stood between the white and the reef: a fresh helper shown eight pairs found it in five. It is asked now of the foam that is
    laid there. Every step of the foam's patterns, the white mass's light and the swell lines is likewise left out where it counts for nothing.
108. **The sea's shader is worked out in full precision** (23 December 2026). For half a day its colours were worked out in
    half precision (`mediump`) and its places in full, since the phone's card can do two such sums in the time of one. Ryan's phone:
    41.1 frames a second with it, 41.6 without. It bought nothing, and every new number had to be one or the other: it is gone.
109. **The sea beside the breaker counts as lower by no more than half its depth** (23 December 2026;
    `OVERLAP_LOWER_OF_DEPTH` in `water.vert.glsl`). It counts as a quarter of a metre lower along the strip's edge, so that
    the breaker is the one seen where the two overlap. Over a hand's depth of water that put it behind the reef, and a wedge
    of bare reef flashed beside the strip for a thirtieth of a second as a wave ran in. A cause named from the code was wrong
    here too; painting the two meshes in two colours showed it at once. At a fifth of the depth the two fought along the edge
    from the air, at four fifths the wedge was back; at half there is neither.
110. **What is finer than a dot goes by degrees, in the picture of what is under the sea** (23 December 2026; `patternShown` in
    `terrain-declarations.glsl`, `samples` in `sea-config.ts`, `colourInsideEdges` in `sea-layers.ts`). Ryan, walking the beach
    with the phone: things under water "look very pixelated and flicker a bit". That picture is half the canvas each way, 309 by
    585 dots on his phone, and seen from a beach one of its dots is up to a stride of the floor long. Drawn by itself, and beside one four
    times finer averaged down, it had three faults. *The ground's noise has no smaller copies of itself* (so that it may be read inside a
    branch): turtle grass and the reef's edges, cut out by patterns as fine as a hand, were blocks that changed at each step. Each
    pattern now goes as a dot outgrows its cells, and the cut it had a say in is softened by as much. *Nothing smoothed the edges of
    shapes*: a coral smaller than a dot was full white in one frame and gone in the next. The picture now gathers four samples to a dot.
    *And that alone did no good*: a dot that a triangle only touches is coloured as the triangle would be at the dot's middle, off its
    edge, and slivers of coral sparkled with whatever that came to. What lives under the sea is coloured inside its edges (`centroid`). Not the
    ground or the water, which tell their facing from dot to dot. Flicker, as how far a dot is from halfway between the frames before and
    after: 1.6 to 0.8 off the south beach, 6.2 to 4.8 in the lagoon, where the net of light is most of what is left; the shapes alone, 6.0 to
    3.1, where the finer picture has 2.2. *Two guesses were wrong*, that samples alone would do it and that the coral's relief sparkled.

111. **The sheet of water a wave throws up the beach is drawn by the sand, from a picture of the shore as it stands now**
    (23 December 2026; `src/sea/swash-picture.ts`, `src/world/swash-on-sand.glsl`). The sea's mesh cannot draw a film of water a finger deep:
    within a hand's depth of the edge it and the ground disagree. So the sand's shader draws the sheet, its froth, the lace behind it, the
    thread it leaves and the wet sand. Where a sheet's edge stands is a matter of the direction from the centre alone, so it is worked
    out once a frame for each of 4096 directions, into a picture of four rows: the shore's own picture (so the ground still reads 13), the sheet
    seen, the one before it, and the next one coming up over it. The timing is `timing.glsl`'s, which the program shares. Needs WebGL 2
    and half floats; without them the ocean's beach has no sheet. *It starts from below still water* (`SETS_OUT_BELOW`): the sea draws down before a wave, and a
    sheet that began at the still sea's line had its first metre or two at once. *The next sheet's front is drawn before it is the higher one*, or its
    froth was there from nowhere, in patches. *Where one sheet gives way to another between two dots of the picture, the nearer dot is
    taken whole*: blended, the sheets' numbers ran through all between, and drew a sheaf of straight streaks for a few frames.
112. **A small wave is white to the beach, by its own white water** (23 December 2026; `water.frag.glsl`). It ran in as a pale blue-green roll with a
    bare front. Two old rules took its white away: it was drawn only where other foam already lay, and foam was let on to the sand only in fixed tongues,
    between which the wave was cut through in blue windows a stride wide. Both rules stay for lying foam; the white mass is let past them. *Four
    causes named from reading were wrong* (its height, its place, its gaps, the bulges of its foot). Drawing the wave with one ingredient to each colour,
    the last steps too, showed each time in one picture which step threw the white away.
113. **A small wave's white is torn and dimmer than a big one's** (23 December 2026; `SHORE_WAVE_*`). It is half clear water. Lit as the reef's
    wave is, half of its dots lay between 244 and 250 of 255 and it was a bolster; in the photograph of one on coral sand its white runs from 141 to 223
    (a darker exposure). Ours now runs from 190 to 241 (5th to 95th in the hundred), and has gaps told by its fine froth, wider as the last of it goes.
114. **By night foam loses 0.62 of its light, not 0.75** (23 December 2026; `foam-in-this-light.glsl`). The surf was darker than the sand it
    ran up. This is every foam's rule, and the spray's.
115. **The very top of a crest is level** (23 December 2026; `CREST_LEVEL_WITHIN` in `wave-shape.glsl`). It came to a point, which the mesh's rows
    met or missed, and the crest line had teeth.
116. **On the shore a bore's lumps are laid by their place, not by how far they are behind the crest** (23 December 2026; `laidByPlace`,
    `SHORE_LUMPS_*` in `water.frag.glsl`). Close to, the white was rows of upright strokes, like a bar code. How far a dot is behind the crest is told
    by the seconds since the crest times the wave's speed here, and close to the beach the speed falls as the seconds grow, so that
    the number stood still over a stride of water. Now the lumps go by half the metres off the beach (which the water carries with it) and half
    the distance from the atoll's centre (which it does not), and run in at 1.9 m/s. Either alone left strokes, the first where the
    water surges in, the second down the face. *And the scale is one number for the whole beach*: it used to fall a little with every metre
    out, which was harmless to a number of a few metres, but this one holds the time and is hundreds of metres, and the two cancelled again.
    Beyond about 26 m off the beach the old rule stands, and the change from one to the other wanders so that no line shows.
117. **Froth on the sand is a heap of bubbles** (23 December 2026; `FROTH_CREVICES` in `swash-on-sand.glsl`). It was a smooth ribbon. The
    foam picture's net, read at two sizes, is now the dark between lumps and between the bubbles on them, and cuts the froth's edge as well as shading it.
118. **The lagoon's shore has ripples in a light wind** (23 December 2026; `LAGOON_RIPPLES` in `lagwave.glsl`). Its waves came only from a wind of
    0.4 up, and below that its edge was a still line. Now they begin with the first breath of wind, at three tenths of a medium wind's waves, and
    are what they were from 0.66 (the usual breeze) up. No wind still leaves it glass.
119. **Sand is flat where the swash has wetted it, and nowhere else** (23 December 2026; `wettedBySwash`). For an hour the loose sand began higher up the
    ocean's beach, to keep its dimples out of the wet: between the two lay some strides of bare, burnt white. The height is what it was, and the
    swash itself says what it has washed flat.
120. **The sea is solid, and drawn before the land** (23 December 2026; `drawnBeforeLand` in `water-config.ts`). Since the picture of what is under the sea
    holds everything that shows through it, no dot of the surface is see-through; but it was still drawn last, as glass is, over ground that
    had been coloured for nothing. Now it goes first and the ground, the plants and the sky are not coloured where it hides them. On this
    machine's card a whole frame takes a tenth to a fifth less for that alone. No picture changed. *The far sea now hides what lies behind
    it*, so the sky's dome, which stood at 3000 m, had to go past the sea's edge at 6800, or it covered the last row of the sea.
121. **The sea's shader holds only what the eye can now meet** (23 December 2026; `suit` in `water-materials.ts`). Seen from below, with white horses, in a
    debug mode's colours: each was behind a test that most frames fail, and Ryan's phone paid 3 to 6 ms a frame for their being there. Each is now a
    define, set as the eye goes under, as the wind passes 0.74, or by the debug panel. With 120, a frame takes this card 27 in a hundred less looking out
    from the shore, 45 looking down at the water's edge, 18 looking back from the water.
122. **All shaders are asked for at the start, side by side** (23 December 2026; `core/start-shaders.ts`, `tools/three-patches-plugin.ts`). three.js waits for each
    before it asks for the next, and builds none until it is first drawn, which is a halt in play. Twice as many are now built before the first
    frame, and the start is a sixth shorter here (8.2 s for 9.8). *`renderer.compile` was no way to do it as it stands*: it works out each shader's long
    name afresh for every object in the scene, 2 s of the program's own time.
123. **Light on shallow sand goes by the water over it, and not by the wave's sheet** (23 December 2026; `SMALL_NET_*` in `swash-on-sand.glsl`). The small net of light was
    the sheet's: it slid with it, stood still wherever the sheet came to rest under the sea, and ended there at a hard line. Now it shows wherever water
    lies on the sand, comes in by degrees with its depth, and its two layers drift each its own way.
124. **Shallow water is green before it is blue** (23 December 2026; `DEEP_GATHERS`, `GLOW_COMES_IN` in `water-veil.glsl`). Ryan: "get our shallows
    closer to the reference photos". Two blue lights were there whole in the first metre of water: the deep's own, and the glow of what hangs in
    it. Both now gather with depth, the blue slowest, so that the shallows turned and the channel and the open sea kept their blue. Turning
    the glow's colour alone was tried first: it matched the sand, and made the deep channel and dark coral emerald. *What is left of the blue in the middle
    distance is the sky mirrored there*, and stays: with no mirror our water keeps the photographs' hue to the horizon, but the mirror is
    the law's, and photographs like these may be taken through a filter that takes it away, which an eye has not (`LOOK.md`, "The shallows' colour").
125. **The screen is cleared to a colour between the sky's and the sea's** (23 December 2026; `core/onto-the-screen.ts`). Now and then this machine's card
    leaves one of a dot's four samples unwritten along an edge, the horizon's or a wave's back, for one frame: about one picture in fifteen just after a page starts or the eye leaps of the
    eye, in the builds before 120 and after it alike, and none in a thousand with the eye still or moved within one page. Cleared to pink, the thread was pink; cleared
    to black, a dark line on the sea. In the new colour the same thread is 15 of 255 off its neighbours where it was 30. Why the card does it is not known,
    nor whether the phone does. A picture that needs a colour of its own behind it sets it (`under-water-picture.ts`, `sky-pictures.ts`).
126. **A kind that stands far apart is drawn plant by plant, and not by squares** (23 December 2026; `world/gathered-instances.ts`, for the trees, the shrubs
    and the palms' trunks). With the sea made cheaper, the phone read 30 frames a second looking inland and 30 to 40 looking back at the island. Counted, 516
    draws looked back at the island, for a square was a draw for each part and shape of its kind, and two trees made a square; and a square takes the shape its
    nearest corner asks for, so that ten shrubs, none nearer than 7 m, stood in the shape for within 7. Now each shape has one mesh, filled with the plants in
    view as the eye moves, nearest first, each in the shape for its own distance. The shadows have a mesh of their own, there only in the frames that draw
    them, for a plant behind the eye casts one too. What stands close together (grass, fallen leaves, fronds, coral) stays in squares (51, 58).
    *What the mesh holds is what is in view*: whoever asks where a kind stands reads `userData.standsAt`.
127. **A plant changes its shape in six tenths of a second, and not over a stretch of the eye's way** (23 December 2026; `CHANGES_IN`). By the way, as a
    square does, it stood half changed, in a stipple, for as long as the player stood still, and some plant in view always did: in twelve
    shuffled pairs, eight could not be told apart and the other four were chosen by whose stipple was the smaller. By time, a view that is
    stood and looked at has none, and what a tenth of a metre's step changes fell by a third (`walk-changes.ts`).
128. **What nobody can see is not drawn** (23 December 2026). Every shell and starfish of the beaches was drawn at any distance, and the crabs, a dot or two tall across
    the lagoon, in their full shape; both twice, for the picture of what is under the sea had them too. The finds now stand in squares out to 32 m, a crab
    has a plain shape beyond 6 m and none beyond 40, and neither is ever in the sea's picture. The ground from afar was a triangle pair for every 2 m, flat or not:
    squares that lie within 15 cm of one plane are now one, up to eight a side, a third fewer triangles.
129. **The flat sea is two sheets, a far sea and a lagoon** (23 December 2026; `sea/flat-sea.ts`; the lagoon is a mesh the wind moves since 267, and the far sea is `sea/far-sea.ts`). It was one disc under everything that followed the player, with
    holes thrown out dot by dot where the land and the wave mesh are. Each sheet now ends where its water does, and its shader throws nothing away.
    It was built in the belief that the sheet under the land was what made views inland slower after 120, and *that was wrong*: it changed nothing there. What did,
    found by switching one thing at a time in one page: **water seen between leaves is coloured first and then covered.** Sea first is still the better
    order in every view but among the trees, where plants first would save this card a seventh. When the order of drawing changes, time the views away from the thing as well.
130. **One number says how heavy a wave breaks, and five shapes lie along it** (23 December 2026; `heavinessOf` in `wave-timing/timing.glsl`, `SHAPES` in
    `breaker-shapes.ts`). Ryan: "currently in deep water we only have a shape that is close to the heavy/barreling end". The number goes from 0, soft, to 1,
    heavy: from how steeply the floor rises for a wave of that length and height, a little softer for a small wave, then the wind, then chance, a share for
    each wave and a share for each stretch of its crest. The picture of shapes holds soft, crumbling, plunging, barrelling and heavy side by side, and the
    shader mixes the nearest two. Of a hundred places round the reef 11 now break soft, 23 crumbling, 36 plunging, 22 barrelling and 9 heavy; off home, where
    the reef is steeper, 5, 30, 40, 19 and 6. It costs this machine's card 1 to 2 in a hundred. The debug panel holds every wave at any one of them.
    *What it taught:* (a) shapes can only be mixed where the same thing happens in both at the same stage: with one's lip landing sooner than the next one's, the shape
    between folded through itself, so every lip lands at stage 1 and how long that takes is `stageOfLip`'s. (b) The mesh and the cloud over it must ask one
    rule when the white begins (`whitensFrom`, `whiteOnFront`): with two, puffs hung as smoke before a clear face. (c) What a wave does where its lip lands must start
    from where *that* lip lands: the splash was thrown from one place for all, and a small lip's hung as mist over clear water. (d) A small lip goes white
    from where it strikes, upwards: white all over at once, it hung on the face as a ruled curtain first.
131. **What the water has carried off evens out and is forgotten** (23 December 2026; `CARRIED_SPREADS`, `CARRIED_FORGOTTEN` in `foam-picture.frag.glsl`). Ryan: "stretched
    and oily in appearance". The ripples lie where the water has carried them, and the foam picture adds that up from frame to frame. Nothing took
    any of it back, so two places a stride apart came to differ by metres, and the ripples between them were drawn out: after five minutes of play a
    twelfth of the reef's water had them twice as long as they should be, or more, and a fresh page never showed it. Each place now takes on some
    of its neighbours' and loses a little with time, and after five minutes there is none. *Whatever adds up over time is looked at after minutes, not
    seconds.*
132. **The sea's slope is measured over half a metre** (23 December 2026; `SLOPE_STEP` in `water.vert.glsl`). Ryan saw long white spikes where waves meet the shore at the islet's
    horn. How far a point lies behind a crest is divided by how steeply that changes, and that was read over 10 cm, from a picture of arrival times in half
    floats: 30 s in, those come in steps of a thirtieth of a second, 7 cm of a wave. So most of what was read was the step, a new one for each ring
    of the mesh, and each ring was a spike. Two causes named from reading the shader came first, and were wrong; drawing the distance, the raw one and what it is
    divided by, each by itself, showed it at once.
133. **Beside a passage, a broken wave's white works its way along the crest, and no wave stands up in water too deep for it** (23 December 2026;
    `whiteSpreads` in `sea-config.ts`, `spreadAlongCrests` in `swell-crossings.ts`, `shallowEnoughFor` in `timing.glsl`). Ryan's picture showed scraps of
    white water and torn mesh alone in the blue. How long ago a wave broke is carried in along each ray by itself: beside the corner of a reef one ray had
    crossed shallow water and its neighbour never had, so a wave seconds into its collapse stood next to one that had not begun. The white now spreads
    along the crest, a third of a second later for each metre, and where the floor falls away the wave is let down.
    *It came back the same evening, and worse* (mended 24 December 2026): a white tape across the passage, for the heap of white water went by time and height alone, and what had hidden it was that the wave model made no foam there. A line
    changed for black teeth at the foot of the reef's wave (222815f) took that away. How far a wave has turned white (`turnedWhite` in `waves.glsl`) now goes by the depth too, and the heap, the shade before it and its likeness in
    the water all ask that. *After any change to the white water, look at this corner* (bearing 199.5 degrees, 192 m out, 9 m up, at 59.5 to 61 s) *and fly round the reef:* five commits went by before anyone did.
134. **A wave's face mirrors by the plain law of water** (23 December 2026). It had a law of its own (`FACE_MIRRORS_POWER`) that greyed it. Without it the faces are the smooth deep
    green of his photographs.
135. **Mist comes off the crest itself, as drops** (23 December 2026; `MIST_...` in `surf-cloud.vert.glsl`). Of a burst's puffs nearly half now leave the
    crest as it goes over, rise a little, and are left behind as the wave runs out from under them. *First* they were round balls, *then* long clouds that hung over the
    crest: a puff has to start on the crest, be drawn as round drops however wide it is, and be tested for depth as lying behind it.
136. **The wall of a tube is clear until the splash fills it** (23 December 2026; `foamReaches` in `breaker.vert.glsl`). The wave model turns the whole front white as the
    lip lands, and through the opening of a heavy wave its back wall was a pale grey plate.
137. **A soft wave's white comes down in tongues** (23 December 2026; `ROLLER_UNEVEN_...` in `breaker-front.glsl`). It lets go in patches 5, 2.6 and 1.5 m long, each up to two
    stages before or behind the rest, with clear face between. *What it taught:* the mesh's columns are 0.4 m apart, and a patch of a metre came out as a tooth;
    the toe's edge has one width that works (`ROLLER_TOE_WIDE`): half of it was a plain hem, three times it confetti; and a patch ahead of its time must lose its lead slowly, or its
    white runs back up the face.
138. **White water has the light and shade that photographs measure** (23 December 2026; `docs/LOOK.md`, "White water, measured"). Ours was half as varied as
    the real thing and never dark enough. The variety is now in the cloud, whose puffs stand in clumps of light and shade; the same change made to the solid mass under it did nothing that
    could be seen, for the cloud covers it. And the foam left lying behind a wave is never quite opaque (`LYING_FOAM_AT_MOST`), so that its lace shows at once.
139. **The shore break is a breaking of its own, drawn by the reef's strip at the shore's size** (23 December 2026; `onShore` in `crest-place.glsl`, `strips` in
    `breaker-config.ts`). Ryan: "our smaller wave breaking on shore are technically just a smaller version of the larger and they too at times should curl/barrel".
    It was a ramp of white painted dot by dot on the sea's mesh. Now a second mesh of the same shader follows the crest along the ocean's beaches, 9 m deep
    where the reef's is 20, with its columns 20 cm apart; everything in the shader that is a length goes by the wave's height or by `ofBreak`, reef or shore.
    The wave has a second stage of breaking, from where it meets water too shallow for it (`shoreStageOf`), and a heaviness of its own, softer than the reef's with more chance in it
    (`shoreHeavinessOf`): mostly it crumbles or folds, and now and then throws a small barrel. *First* only the colouring of the old ramp was changed: it stayed a white bolster.
140. **The wind's short waves come ashore as a hand's height of torn white** (23 December 2026; `SHORE_WINDSWELL_...` in `wave-shape.glsl`, `SMALL_BORE_...` in
    `water.frag.glsl`). They hardly grow over the shallows, whiten in patches along the crest, and have lumps half the size. Every width in the shader of a bore was made for a wave
    a metre high: on these it was a slug, two metres of white, ending in a block. *What is drawn at another size is gone through length by length.*
141. **The sea under the sand is not coloured** (23 December 2026; `LAND_COVERS_FROM` in `water.frag.glsl`). Both the sea's mesh and the shore's strip reach some metres up the beach, under
    the sand, which is drawn after them and hides them: to an eye on the beach, up to half the screen was coloured as water and never seen. The new strip had cost a quarter
    of the frame there, and fewer triangles, fewer pieces and a narrower strip each saved nothing; colouring the strip in one flat colour showed at once where it went. With what
    lies under the sand left out, the view out from the beach costs what it did before the shore had a strip, and the view down at one's feet less.
    Along the beach it costs this card 9 in a hundred more between waves, and a quarter more for the two seconds that one breaks at one's feet.
142. **Until a lip is thrown, its rows are lit as the sea is** (23 December 2026; `facesOut` in `breaker.vert.glsl`). They stand together at the crest as a rim a finger high,
    and it faced the eye and mirrored dark water: a pencil line along the crest, which looked like a crack in the mesh and was none.
143. **Only foam that is drawn hides the floor** (23 December 2026; `FOAMY_WATER_HIDES` in `water.frag.glsl`). Water was made all but opaque, in its own dark green, wherever the wave model
    *expected* foam, before any was drawn: every edge of white water had a dark rim, and every hole in its lace was filled with paint. A fresh critic, shown our pictures beside
    the photographs, named the rims and slabs first ("polystyrene"). The water without its foam, drawn by itself, showed it at once. Now such water is a little cloudy and the lace lies on clear water.
    With it, for the same critic: small waves are torn lace on the reef flat as well as on the beach; the shore's white begins and ends through the pattern of its froth, not at full
    thickness (`SHORE_WHITE_BEGINS_TORN`); and whatever is white has foam, for at the foot of the reef's white water some of it had none and was a row of black teeth.
144. **The mist hangs on the crest, and the bursts stand apart** (23 December 2026; `MIST_...`, `CLUMPS_STAND_APART` in `surf-cloud.vert.glsl`). Left behind by metres, the mist was three balls
    of dots over unbroken water; it is wider, thinner and lower now, and starts nearer. Bursts all of a height were a clipped hedge: a few are now tall, with long low stretches between.
145. **What is heard of the surf is the waves near by** (23 December 2026; `sea/surf-heard.ts`, `audio.ts`). The sound was one noise, set by the reef alone, and as loud at the reef as in the forest. Now three parts
    follow the breaking at both the reef and the beach abreast of the player: a thump where a lip lands, which is as strong as the wave is heavy (130); the roar of white water; and the hiss of its froth, which does not carry.
    Nobody here can listen: the page renders its own sound while its waves run, and each octave of it is measured against recordings of a shore break, small spilling waves and storm surf. On the beach the
    octave at 5,600 hertz is now 10 dB stronger than it was, in the forest 3 dB weaker. *How it sounds only Ryan can say.*
146. **What is drawn on white water is laid along its surface, and by metres that are really there** (24 December 2026). A second fresh critic named the foot of the reef's white water (a comb of pale stripes ending
    in dark teeth, or a fringe like crochet) and loose white slabs on the reef flat. Each was a pattern read by the wrong measure. *The comb:* a low bore's front is all but upright, and its billows
    were told by the metres ahead of the crest alone, so 30 cm of height was one row of the picture; how far a place lies below the crest counts now (`alongHeap` in `breaker.vert.glsl`).
    *The teeth and the crochet:* the foot was broken up by the pattern of the foam on the sea, which is laid from above; it is broken by the white's own froth. *The slabs:* the other swell wraps
    round the reef's points, and there its crests run in towards the atoll's centre, while their lumps were told apart by their direction from it; they go by their place (`laidByPlace`), and white
    that is only half formed is torn (`BORE_IS_WHOLE`). The comb took three tries: the path was measured against the slope's true length, down a column of dots, only after two causes named from looking.
147. **Lumps the size of the wave** (24 December 2026; `SHORE_LUMPS_FINER` in `billows.glsl`). The shore's waves had the reef's lumps on a heap a quarter as high, and so were smooth. Both the mesh and the shader read
    the picture of billows twice as small there. The heap has its lobes from the moment the lip lands (`LOBES_COME`): its foot was a straight low wall at first, and seen along the wave it was a cut.
148. **Thin white has light from every side** (24 December 2026; *its light taken out again the same night, 155*). The scraps and threads at a heap's foot were lit as if they lay deep in its shade, and were lilac. They
    are bright, and the foot is lace on clear water. And the puffs are lit by their own clots (`CLOTS` in `surf-cloud.frag.glsl`), which is what gives the big white water heaps and hollows. Baring
    the mass under them to show its lumps was tried first, and was worse: its top is a smooth line, and the puffs are what break it.
149. **Over the crest, jets and not billows** (24 December 2026; `BURST_IS_THROWN`, `JETS_WIDE` in `surf-cloud.vert.glsl`). A billow with the sky or the sea behind it is a round dome. Nearly all of the burst is thrown up from a
    point now, taller than wide, and many of the rolling puffs start at the very crest, which was a ruled line. A soft wave's puffs come in by degrees (`PUFFS_COME_IN`): whole at once they were tufts of wool.
150. **The foam a big wave leaves is an open net from the crest on** (24 December 2026; `LYING_FOAM_AT_MOST`, `MASS_IS_WHOLE` in `water.frag.glsl`). Right behind the crest lay a flat grey-green film, and lace only further off.
    Less foam did not mend it: that shortened the trail and left the film. Drawn as numbers, the lace pattern was above the cut nearly everywhere there, and the thin tail of the white mass, which has no lace, was laid over it. So lying
    foam is never thicker than its holes, and the mass counts as one only where it is nearly whole.
151. **A small wave of the wind's is a broken line of white** (24 December 2026; `SHORE_WAVE_GAPS`, `SMALL_BORE_FOOT_NEARER`). From above, each was a solid bar two metres wide with a blunt end, on the reef flat and off the beach. Its gaps
    open sooner, and its white reaches less far down its front. Tried and left out: thin puffs lit from every side, as the scraps at a heap's foot are (148). It faded a lilac smudge that lasts a fifth of a second beside the
    shore's landed white, and washed out the heaps and hollows of all the rest.
152. **White water with a low sun behind it is in shade, and its thin top edge alone shines** (24 December 2026; `sunIsBehind`, `GRAIN_FROM_BEHIND` in `white-water-light.glsl`). A third fresh critic saw the white glow at dusk as at noon, against the
    light. The rule asks two things apart: how squarely the sun stands behind, on the level, and how low it is. Asked as one angle, it shaded the shore unevenly and the afternoon as well. What is lighter or darker than the usual keeps
    its difference in the shade, and a hollow there may be darker than any white in the sun (`HOLLOWS_FROM_BEHIND`): cut off at the darkest of the sunlit white, the whole near side was one flat blue-grey. That dark end
    has a colour of its own, near to grey (`WHITE_WATER_BELOW_FROM_BEHIND`). Got by running the noon's mix on past its blue end it was more blue and not more dark, "like paint or ice" to a blind judge, which is the fault Ryan
    named in the sea's colours before (105).
153. **The foot of the reef's wave has gaps, and the water before it is in its shade** (24 December 2026; `HEAP_FOOT_GAPS`, `FOOT_SHADE` in `water.frag.glsl`). From the reef flat the white ended in a clean line metres long, on what looked like dry
    rock. It was broken up by how white it is, and seen edge-on that falls from all to nothing within one dot; it is broken up by its height above the foot now, between its lumps. The white stands in the way of half the sky, so the
    water at its foot is darker. *Not on the shore:* there a wave is told to be white all along, broken or not, and the shade was a dark belt before it.
154. **Spray keeps its fine drops, is bitten at its edge, and covers the crest** (24 December 2026; `CLOTS_BITE` in `surf-cloud.frag.glsl`, `ROLLERS_START` in `surf-cloud.vert.glsl`). Every puff ended in the same soft round edge, a pom-pom. The
    clots that give a puff its light now bite into its thin edge; that picture was read already, so it costs nothing. *Gathering the drops in the clots as well was voted out:* a blind choice of twelve pairs called them "flat pale flakes" in each
    pair that showed spray against the sky or the sea. And between the bursts the crest was a ruled line: more of the rolling puffs start at the very top, the same number in all. Lumps on the crest of the mesh itself were tried for that, and
    close to they were straight facets, for its columns are 0.4 m apart.
155. **A rule for scraps had blanked the whole of a sinking wave** (24 December 2026). The light for thin white (148) was added wherever the heap counts as thin, and as a big wave sinks to a bore all of it does: for the last two seconds it was a blank
    white sheet, with a white rim along every foot. Two causes named from looking (too light a foot, light cut off at white) were each tried and changed nothing. The rule is gone: the foot's gaps (153) do what it was for.
156. **The shore's small waves are clear and bright** (24 December 2026; `SHORE_LIP_IS_GLASS`, `SHORE_HEAP_FOOT_LIT`, `SMALL_BORE_IS_THIN` in `water.frag.glsl`, `SHORE_BURSTS_LIT` in `surf-cloud.vert.glsl`). A wave as high as a knee has no shade of
    its own to stand in: its front was a slate-blue slab, and a puff in a big wave's shade a bruise on clear water. Its lip is a clearer sheet that whitens at its edge: white all down its threads were a comb, and with a third of that white it was
    plain green glass, so it has most of it. The last of the wave is lace, thinner than a big wave's by a little: by a quarter, it was a grey film. Its rolling puffs start lower on the wave than the reef's
    (`SHORE_ROLLERS_START_TO`), for one stands beside these waves and sees the near edge of the white, which was cut out as with a knife; lower still, and the top of the heap is a bare stripe. *Gaps in that edge, as the reef's
    foot has (153), did nothing for it.*
    Its falling lip was a row of even bars to every judge. Finer threads and bunches of threads were tried and were bars still; each pattern drawn by itself showed why: they are laid by the metre down the lip, at the reef's measure, and
    over the half metre that a shore wave's lip falls not one of them changed. They change eight times as soon there (`SHORE_LIP_CHANGES_SOONER`).
157. **A sheet of water reads the picture under it only a little towards the picture's edge** (24 December 2026; `READS_TOWARDS_EDGE` in `water.frag.glsl`). At the foot of the screen the wash bent its reading past the edge of the
    under-water picture, which repeats its last row there: a line of chevrons mirrored along the bottom of the view.
158. **Left out, or left alone** (24 December 2026). *A rounder tube for the heaviest waves:* thrown further and with a thinner lip, shape 5 hardly changed and its tip tore. How open a tube looks goes by how slowly the lip peels along the crest, which is
    Ryan's to choose. *A dashed dark line, one dot wide,* where the breaker's strip and the sea's own mesh meet: the critic had it in one picture. It is a single frame, about one in six hundred with this card to itself and up to one in
    twenty-five with several pages drawing at once, and it was there before that evening's work. Leaving dots out at the end of the shader and not at its start did not change that, and was taken back.
    *Wider gaps at the foot of the reef's wave* (153), for its last second, when the foot is a straight line again: they opened brown holes in the middle of the white.
    *What the blind rounds said* of 152 to 157 against the build before them, each round by a fresh helper: twelve pairs, seven for the new and four for the old, whose reasons were taken; twelve more, eight and three,
    the three all of the shore; ten of the shore, five and four, which is no preference; and, the shade at dusk made grey, ten late in the day, all ten for the new. (It was made a little lighter after that, at that judge's word, and the shore's
    lip mended: neither was put to a blind round.)
159. **A foot that comes down in tongues has only a quarter of the lobes** (24 December 2026; `ROLLER_LOBES` in `breaker-front.glsl`). A small lip whose white slides down the face (the second of the five shapes) had square notches in its
    foot. The lobes that make a landed splash's foot ragged come on within half a stage of the landing, and here one stretch lands well before the next: they were whole on the one and absent on its neighbour a metre away. *Two causes named
    from reading were wrong:* the bare toe was not the puffs' (brought in at once and low, they hung as smudges under the lip, and left the crest of the reef's ordinary wave a ruled line), and evening out when each stretch lets go left the steps.
    Each thing that varies along the crest, switched off by itself, showed it in one sheet.
160. **The breaking waves' strips are thinner far off, and eight pieces are drawn as one there** (24 December 2026;
    `strips` and `piecesJoinedFarOff` in `breaker-config.ts`). Looking back from the deep, the two strips were 56 draws; they are 21, with
    under half the corners. *A blind round of twelve pairs:* the cheaper was picked five times and the dearer twice.
161. **The wave mesh draws its finest within 35 m, not 60** (24 December 2026; `finestDetailWithin`). Its rows were laid so close for the
    breaking crests, and those have strips of their own now. *A blind round of ten pairs:* ten ties. 15 to 40 in a hundred
    of its corners are saved in every view of the sea.
162. **Among plants the sea is drawn after the land, and elsewhere before it** (24 December 2026; `sea-drawn-when.ts`). The sea is the dearest
    thing to colour, and from behind the hedge or in the grove most of it lies behind leaves: drawn last, it is coloured only where it
    shows. From the open beach the other way is cheaper by as much, so fifteen spots ahead of the eye are asked whether plants stand there. The
    picture is the same either way.
163. **A palm's crown and a rock are chosen one by one, as trees are** (24 December 2026; 126, 127). They stood in squares, each a draw for each shape. 498 draws are
    352 looking inland from the beach, and 572 are 372 from the deep, and the program's own time falls by a seventh looking inland. A frond's sway now goes by where
    it stands in the world, where it went by its place in its square.
164. **Two shaders leave out what cannot be met** (24 December 2026), for the phone pays for code that never runs (121). *The sea on a plain day*
    (`WATER_ON_A_PLAIN_DAY`): by day, in some wind and with nobody's wake on it, it is built without the moon, the wake and the sun's
    image in a calm. *The ground above a metre* (`ON_DRY_LAND`), which is never wet: without the reef, the grass beds, the net of light, the wake and the swash. It is
    a third of the whole ground's shader, 1,342 of the card's own instructions where that has 4,111. Both draw the same picture to a level in 255, held against builds without them over
    three winds and eight times of day. (A tile with both kinds of ground is two draws.)
165. **White water is worked out only within reach of a bore** (24 December 2026; `reachesBore`, `BORE_REACHES` in `water.frag.glsl`). It was worked out everywhere
    behind a wave that had broken, and came to nothing there.
166. **A break runs along its crest more slowly** (24 December 2026; `bays.secondsLate`, 3.4 where it was 2.4). Ryan, of the heaviest waves (158): "breaking a bit more
    slowly sounds good if not a major change". It is one number and holds for every wave on the reef, heavy or soft: a typical break runs at 11.7 metres a second where it ran at 14, the
    lip comes down along a steeper line, and a heavy wave's open end is rounder. At 4.2 s it gained little more.
    *Measured and left alone:* the parts of the sea's mirror, each a hundredth of a frame or less; the picture under the sea; a far floor fitted to 0.6 m (0.3 is in). *A trap:* a wind below nought, which no weather
    gives, blacks out the sea and the clouds.
167. **No leaf is black in the shade** (24 December 2026, by night; `neverBlackInShade` in `leaf-light.ts`, `leastLightOnALeaf` in `looks-config.ts`). A bush under a tree was
    "a black hole with a few green rosettes in it", the first fault on a fresh critic's list of the whole scene: 18 of 255 in its middle tones where photographs have 67 to 104. A leaf now has at least a
    share of the lamp's full light, wherever it faces and whatever stands over it, as light that has come through the leaves above and is greener for it. At one share for every kind the pale plants glowed and
    the bushes' wood was lit as leaves are: so a bush has 0.34, a fern 0.18, the lilies and the pandanus 0.1, and wood, told from leaf by its colour, a third. *A blind round of eight pairs:* seven and a tie.
168. **The surf far off lies low and wide** (`ROLLERS_FAR` and the numbers under it, `surf-cloud.vert.glsl`). Few puffs are drawn there, and each stood by itself on the white's edge "like trees on a hill". From 45 to 110 m they
    come to lie lower and several times as wide, most of them flat and one here and there higher. *Six of eight pairs;* the two lost were for an edge too smooth, and it was made rougher after them.
169. **Clouds are wider than they are tall, with firmer edges** (`towerTops`, `edgeSharpness` in `clouds-config.ts`). The great ones rose to 6.4 km and stood along the horizon as posts and blocks of flats. *Eight of eight.*
    The tools that draw views on the card now draw the page's own sky, 4096 dots wide; some of what had been called blurred was the tests' sky, a quarter of that.
170. **Wet sand is the same sand, darker** (`WET_SAND` in `swash-on-sand.glsl`). It had a quarter of the blue taken out and was "another beach's sand", peach beside white: measured in the photographs it has 0.86, 0.84 and 0.80 of
    the dry sand's red, green and blue. And it has grains. *Eight pairs:* the new one in seven and a tie. The judge would have it shine more at dusk.
171. **A crown's far cards have narrower leaves, and a heliotrope's rosette is a whorl** (`laidOpen` in `leaf-rosettes.ts`). Drawn on a card, broad leaves ran together into "lobed leaves like a fig's". They are 0.74 to 0.85 as wide there, the inner
    ones lighter and the outer darker, so that dark shows between. *Eight pairs of eight,* the plainest result of the night. It costs nothing: a card's leaves cover less.
172. **The grove's floor and trunks** (24 December 2026). *Ferns:* twelve long fronds that lean every way, paler and yellower, where there were sixteen in a tight upright bunch; the photograph's green is 1.1 to 1.3 of its red
    and ours was 1.9. *Trunks:* Pisonia's bark picture is nearly even, so its strays from the mean are drawn seven times as far, with a stain in the darkest (`deepened` and `stain` in `bark-laying.ts`). *The sand among the litter* is
    stained where several crowns close over it (`SAND_AMONG_LITTER`), not under a palm by itself, where the photographs have it white. *Nine pairs of nine.* The judge's reservations: the stained sand has no grain of its own, the stains on a trunk are
    soft where a real one's are crisp, and a real frond has fewer, broader lobes on a stalk that shows. And a dead frond's weathered end is browner: a true grey was "steel blue to navy" in the sky's light.
173. **The hedge at arm's length** (24 December 2026; `darkTowards` in `plant-stems.ts`, `addBerry` in `rosette-flowers.ts`). *Its stems* were "flat pale yellow stakes": three-sided, and lit by a light that comes from no side. They have five sides, the one turned in and
    down darker, a grey-brown, and are rooted deep enough for a bush on a slope. *Its berries* were eight-faced beads twice a pea's size, which showed as pale squares in the air; *its flowers* half as long again as real ones and square-ended. Both were taken at first for
    sun flecks with the shadows' dots showing at their edges, and then for scraps: drawn at four times the size they were plain at once.
174. **Plants are drawn nearest first** (24 December 2026, by night; `nearest-first.ts`). three.js puts what is solid in order by shader, and by distance only within one: a far tree was coloured in full and then covered by the hedge before the eye.
    Each mesh now has its turn by how far off the nearest thing in it stands, in steps of eight metres (of three it gains no more, of twenty a third less). *The same picture;* 11 to 12 in a hundred less for the card looking inland and in the grove at
    a desktop's size, 7 at the hedge, nothing on the open sea; 0.05 ms dearer for the program. (A first pair of pictures differed in a dot of twenty, and it was the old build that differed from itself: drawn again, ten dots of 921,600.)
175. **A leaf reads the shadows' picture four times, and everything else nine** (24 December 2026; `SHADOW_ON_A_LEAF` in `shadow-reading.ts`). On sand or a trunk the harder edge shows. Among leaves *a blind round of ten pairs* could not
    tell them apart in seven, called one a tie, and in two chose the cheaper. A tenth off the hedge before the eye.
176. **The foam's picture is made for eyes that can see it** (24 December 2026; `nearestInView` in `foam-picture.ts`). It was made on every frame, a third as many dots as a phone's screen, each asked for the waves: 3 to 4 frames a second on
    the phone. It is made ten times a second while none of it is in view (deep in the island), and at every second frame where the nearest in view lies over 42 m off (across the lagoon, in the grove).
    Whether any is in view is asked along 15 lines of sight; asked by balls over the stretch, one of them always reached the eye.
177. **The atoll's fern is painted by rule** (24 December 2026; `atoll-fern-picture.ts`). It wore one frond cut from a photograph, with holes along its midrib and scraps of litter between its lobes. A plant now bears three: old fronds of long wavy lobes, younger
    ones with fewer, and plain straps. *Eight blind pairs of eight;* its lobes were made fewer and broader after them, at that judge's word.
178. **A trunk bends round, and a limb grows out of it** (24 December 2026; `tree-frames.ts`). A bend had three straight lengths however far it turned, and has one for each 0.055 radians; a limb began thinner than the wood it leaves and stood in its end as in a
    pipe's, and now begins as thick as that wood and thins once it is out. And the pale trunks' stains (172) follow the bark's own grain, so that they are pores and scuffs and not green smudges. *Eight pairs of eight.* Left, in that judge's words: the limbs
    are a browner grey than the trunk at the fork; the stains stand one over another down one side; trunks a few metres off are "smooth, like clay".
179. **The spider lily** (24 December 2026; `spider-lily.ts`). "A flat plastic rosette on a carrot": the carrot was an old leaf hanging towards the eye at its full width. Old leaves draw in as they dry and are yellow to brown; dry sheaths lie about its foot; its leaves are dark down
    in the heart, the lower ones in the shade of the rest, with a lighter midrib. *Its flowers* were a photograph on crossed cards, "a wire cage"; they are seventeen flowers of six white petals that curl back, four of them shut. *Six pairs of six.*
180. **Butterflies of four real kinds** (24 December 2026; `butterflies.ts`, `butterfly-picture.ts`). A critic's "unlit yellow scrap, as bright at dusk as at noon" was a butterfly: two four-cornered wings nine centimetres long, of one bright colour. They are
    the blue moon, the wanderer, the meadow argus and the pea blue, each its own size, painted at start-up; they beat in bursts and glide, stand in the trees' shade as other things do, and are one draw where they were two.
181. **The heliotrope at arm's length** (24 December 2026). Its buds were eight flat faces each and showed as "two pale squares"; they are round. Its twigs were "smooth grey pipes", navy in the shade: a weathered buff now, and not further, for a warm brown is copper there.
182. **A palm's fronds are painted twice as fine** (24 December 2026, by night; `palm-pictures.ts`). Each leaflet has an outline, one half darker than the other as it is folded, a yellow foot and, on some, a dry tip; the midrib is orange-buff
    and goes green outwards. Drawn over a stride wide, the old picture's leaflets were strokes of one green.
183. **A twig has rings, and its last length is green** (24 December 2026; `drawScarredBark` in `leaf-atlas.ts`, `youngShade` in `shrubs-wood.ts`). A naupaka's leaves fall and leave a thin scar nearly round the stem. (Short and tall, the first of them were thorns.)
184. **A petal keeps its own colour** (24 December 2026; `petalsKeepTheirOwnColour` in `leaf-light.ts`). The hedge's white flowers were brown hands: a flower took its plant's own tint, and the green of light that has come through a leaf. Two causes named from
    reading were wrong; drawn with each part of the light by itself, it was plain.
185. **A small swell's far side is no mirror from above** (24 December 2026; `SLOPES_EDGE_ON` in `water.frag.glsl`). Thin violet lines lay on the shallows seen from a height, where a slope turned from the eye was given a mirror's light at its edge.
186. **A bend has its many lengths at arm's length only** (24 December 2026; `A_LENGTH_TURNS_BY` in `wood-runs.ts`). 178 had made the trees round at 28 thousand triangles more to a frame looking inland; beyond the close shape they have half
    the lengths, and nothing shows. The lily's further shape has half its petals, wider, and begins at 12 m.
187. **Sand ripples lie in patches and wander** (24 December 2026; `RIPPLES_PATCHY`, `RIPPLES_WANDER_BY` in `ground-colour/sea-sand.glsl`). They were "uniform corduroy over everything": as strong in one place as the next, and so straight that the net of
    sunlight on them was lost. Nothing more is read for it: two noises already worked out there say where. The wind's, on dry sand, likewise. (Calmer by a third later the same night: strong and bent far, they closed into loops, "a fingerprint".)
188. **What the sea leaves lies in a line of heaps** (24 December 2026; `WRACK_HEAPS`). It was spread two metres wide, so thin that only its largest leaves showed, "cut-outs scattered evenly on white sand". The trees' litter on open sand is gathered too (`LITTER_GATHERS`). *Why a sparse scatter
    looks cut out:* a thing's edge there runs along the picture's whole dots, 3 mm each, for its place in the order is kept where its edge should be. In a thick drift it does not show.
189. **The greens of the small plants, measured** (24 December 2026; `tones` and `blueOfGreen` in `looks-config.ts`; `leaf-colour.ts --fifths`). A critic's "neon". *Beach morning glory* had a seventh as much blue as green, where twelve photographs have about two fifths: its picture was cut from a yellowing plant. *And a third of its leaves were never
    drawn:* one cell of its picture is empty, and left bare stalks (`leafCells` in `beach-creeper.ts`). *Beach pea* in the sun was 171 238 101, where its photographs stop at 111 139 76. *Beach sunflower* was short of red and of half its blue, and a neat dome: some of its stems now stand well out of the rest.
    Naupaka was measured too, lies among its twelve photographs, and was left.
190. **An old leaf hangs under its rosette** (24 December 2026; `AN_OLD_LEAF_HANGS`). Held up among its fellows it was a yellow tongue out of every fourth rosette alike.
191. **A palm breaks as a palm does** (24 December 2026; `things-on-the-ground.ts`). A stump's end was a polygon of a few great teeth; it is a shell of hard wood with splinters of every length round a rotted heart, a little below. And no stump stands against a living trunk.
192. **The sea ends at an edge** (24 December 2026, by night; `swash-on-sand.glsl`, `SOAKED_SAND` in `ground-colour/sea-sand.glsl`). Between waves it went milky over its last stride and faded into the beach, "airbrushed". Two causes. The sand under the first
    metre of water was drawn as pale as dry sand, beside a beach that was wet and tan: it is as wet as that beach now, and pales with depth. And a sheet slides back to below still water, so that until the next wave there was no edge at all: the still sea has one of
    its own, uneven, which laps a centimetre or two. Both edges carry a thin lip, dark before it and light on it. No dearer. (Straight and as strong all along, the lip was a drawn line; it comes and goes.) *And the film mirrors the sky as light:* mixed into the
    sand's colour the sky was dimmed as the evening dims the sand, and a wet beach at sundown was brown.
193. **Every leaf shows the sky on its skin** (24 December 2026; `skyOnItsLeaves` in `leaf-shine.ts`). A leaf throws back about a twentieth of the sky it faces, blue and all, which in the shade is as much red and blue as the leaf's own. Only the nearest naupaka had
    it. It is worked out by the corner, which costs nothing that can be measured. Blue to green went from 0.40 to 0.45 in the hedge and 0.36 to 0.44 in the wood (24 photographs: 0.49 in the middle), and at dusk the bushes in the shade are cool beside crowns in gold. Two bounds: none in a
    plant's dark heart, by its corners' own colours; and about half as much in a tree's crown, where the leaves above hide the sky ("milky" without). Stronger, it is a coat of mint. The palms go without: their picture has the sky's grey in it.
194. **What lies on the beach has a shape** (24 December 2026; `beach-find-shapes.ts`). Starfish were flat orange stars, forty of them; shells were squashed balls; pebbles were jagged. There are fourteen sea stars, faded, with round bent arms and knobs; ribbed cockles, spired shells, and
    pebbles worn round. *Cordia's flower* was a flat orange hexagon, and is a crinkled trumpet with a dark throat.
195. **The surface from below is rippled as finely as it is** (24 December 2026; `rippledFromBelow`, `FINER_FROM_BELOW` in `water.frag.glsl`). "Oily": its finest slope came from the foam's soft blotches, and an eye a metre or two under it saw a few smooth slabs, where every photograph has it
    streaked. The ripples' own picture is read once more, a hand across, for the under-water shader alone (3 in a hundred, there only). The far glints were pale ovals in rows, since one soft noise said where; the ripples' heights say it with that now.
196. **Turtle grass is a sward** (24 December 2026; `SEAGRASS` in `sea-plant-shapes.ts`). Short, upright and close in its tufts, it was "planted seedlings" with bare sand between. The same triangles in wider tufts of more shoots with fewer leaves each, half as long again and arching over, run together.
197. **No light probe** (24 December 2026, by night; `src/core/no-light-probe.ts`). three.js works out at every corner, twice for a leaf, the light of a "probe" that the island has not got, and hands its nine black colours to the shader at every change of material. Left out, every picture is the same dot for dot.
    (Drawing near plants first, 174, had made such changes many more: the program took 0.2 ms longer a frame than before the night, and half of that is won back.)
198. **Clouds are heaps** (24 December 2026; `cloud-field.glsl`, `cloud-field.ts`, `cloud-bake.frag.glsl`). Smooth eggs stood alone on the horizon: they were *towers* at their narrowest, filled from side to side, so that the noise which should shape them shaped nothing. A tower is now two thirds full, lower
    where it is narrow, and has low cumulus about its foot out at the horizon (over the island nothing is added). The shade in the creases between lumps was let go beyond 12 km, since the smallest lumps crumbled there: far off the large ones alone have it now, and they are what shows a cloud is round.
    No reading more. Tried and dropped the same hour: surf shaded sooner before a low sun; no difference to be seen.
199. **A sprouted nut is a stalk and folded leaves** (24 December 2026; `coconut-sprouts.ts`). It wore three of the spider lily's straps, broad and smooth, straight out of the nut: "plastic". From the photograph: a bare stalk, and at its top four narrow blades folded lengthwise like a fan, each parting into two
    points, the oldest yellow with a scorched end; the nut is grey. Each face of a fold is lit by itself near the eye, or the folds do not show; lit in full they were a zebra.
200. **A giant clam has shells and a mantle** (24 December 2026; `giant-clam-shape.ts`). It was a ribbed ball with a stripe of bright green, blue or purple painted along its top. It is one sheet now, laid over the lips from the foot of one shell to the foot of the other: shells whose folds fit into one another, a white
    rim, and a dark mantle brightest at its edge. As many triangles as before.
201. **The lagoon's floor has grain, and its algae grow in tufts** (24 December 2026; `SEA_SANDS_GRAIN`, `FILMS_TUFTS` in `ground-colour/sea-sand.glsl`). A swimmer saw a soft blur with stains on it that had a coast like a map's. The rock's fine grain was read there already and used for the rock alone: it breaks the stains into
    tufts and gives the sand its grains. Without the rock's cracks, which are its darkest: with them, rippled sand was dried mud. From above the water nothing changes.
202. **A cauliflower coral's branches are blades, and a bush coral's fingers stand up** (24 December 2026; `cauliflower-coral-shape.ts`, `bushy-coral-shape.ts`). The first was a heap of round clubs, "potatoes"; the photograph
    shows thick warty blades turned every way, each with a pale edge where it grows. A branch of the shared builder can be `flattened` now, for no more triangles. The second's fingers sprang from the
    middle of a dark ball, and it was a sea urchin: each springs from under its own tip.
203. **A limb is what shows from where it begins** (24 December 2026; `THINS_INSIDE_ITS_LIMBS` in `tree-frames.ts`). The lower wood stayed whole up to its fork and closed bluntly after it: a shoulder
    stood out where no limb left it, and a square heel under a limb that turned up; and a limb that set out half its own way faced the ground at once, dark over the trunk's pale rim, "a collar". It is
    whole only where its limbs begin inside it now, and thins from there; they begin as thick as it, nearly along it, and at arm's length with twelve sides. The Cordias, the heliotropes and the
    pandanus have it alike; the grove's stems, which fork five metres up, keep their own.
204. **High cloud is fibres** (24 December 2026; `cloud-bake.frag.glsl`). The cirrus was broken all over into lumps of one size, and the sky wore a fishing net. It is the same streaks read again at
    two finer sizes, three times as long as wide, bent a little by broad noise, and ripples cross it in patches alone. Bent by three times as much it was marbled paper.
205. **A reef's edge crumbles** (24 December 2026; `REEF_STRAYS` in `ground-colour/reef-layout.glsl`). From the air the gardens' mounds were smooth ovals with cut-out edges, for sand gives way to rock where the
    ground is steep, and a mound's foot is a smooth line. The reef's picture and the map of the coral heads are read twice, once a few steps astray by the ground's noise, and there is rock where
    either has it: tongues and single knobs run out over the sand, as in the drone's photographs. Only ever more rock, so that no sand lies on a slope that cannot hold it. Within 1% on this machine's
    card.
206. **Spray and the surf's sound ask first whether water breaks at a spot** (24 December 2026; `src/sea/wave-model.ts`,
    `breaksAt`). Each frame they tried some 110 spots, and nearly all had no wave's front near them, yet each was worked
    out in full for both swells. `breaksAt` stops as soon as a spot is clear of every front; of 400,000 spots compared at
    three sizes of swell it found the same as the full sum at every one. And a rock in the surf is asked about only
    within 110 m of the eye: there are 84 round the atoll, and they were four in ten of all that was asked. Calls a frame
    fell from about 200 to 25, and the program's own time by a tenth to a fifth.
207. **A great boulder coral is packed with knobs** (24 December 2026; `src/world/reef/coral-surface-picture.ts`). The
    corals' picture had soft blotches in its alpha, with crisp pale patches over them that looked like peeling paint
    on every coral. It has close-packed domes there now, with a crease where two meet, as the photographs of Porites
    have; only the coral heads' living sides stand them up, for the smaller boulder corals have lobes in their models. They
    stand higher in some places than others: all alike they were a golf ball.
208. **What is dead of a coral is the pavement's own rock** (24 December 2026; `src/world/reef/coral-colour.glsl`,
    `src/shaders/shared/reef-rock.glsl`). Lumps of rubble and the flat tops of the coral heads were smooth brown clay on
    the richest floor there is. They read the ground's sea-bed picture now, through the same ramp of turf, crust and old
    rock as the ground, which both shaders share. A model says what of it is dead outright, by a share below nothing:
    guessed at from a weak surface, the giant clams were crusted over too.
209. **The fish are three real kinds** (24 December 2026; `src/life/fish/`, `fish-model.ts`). They were one ball with
    flat triangles for fins, painted brighter than white and turned stiffly to and fro. Each kind is its outline from the
    side now, taken from photographs, with a picture of its side painted by rule: threadfin butterflyfish in ones and twos
    and blue-green chromis in clouds round the coral heads, yellowstripe goatfish in schools over the lagoon's sand (where
    each school had a bright hue of its own). A bend runs down the body to the tail as it swims. A fish's side is lit as
    though it leant to the sky, for its scales throw back the water's light: lit by its own facing, one turned from the
    sun was a black shape. Fish are drawn within 45 m under water, where all 170 of the lagoon's were, however far; a view
    of a reef has 15 thousand triangles of fish for 27.
210. **The sea is drawn only across the part of the view it shows in** (24 December 2026; `src/sea/sea-in-view.ts`). Looking inland from the beach, 208 of a frame's 285 draws left no dot
    on the screen, and all 81 pieces of the sea were among them, with the whole picture of what lies under it. Only the card can say what leaves hide. So where the sea comes after the land (162),
    a flat sheet lies 40 cm over the still sea, in 48 sectors round the eye, and the card is asked of each in view whether any dot of it showed: an eye over the sheet sees nothing under
    it but through it. The wave mesh, the breaker and the under-water picture are drawn from the first sector that shows to the last, and not at all where none does. The answers come a frame or
    two late, so a hidden sector shows the sheet itself, in about the sea's colour; and what comes in at the side of a turning view is taken to show. With the answers held three frames late, the worst
    of 170 spots along six walks and turns had 52 of 922 thousand dots wrong; settled, the pictures are the same. Where the hedge does hide the sea a frame takes this machine's card 22 to 29% less (looking inland
    from the beach), and it is level, within 3%, where any of it shows. One sheet not cut in sectors gave half of that: one glimpse brought all the sea back. The debug panel's `draw the hidden sea` turns it off.
211. **From above the sea a fish is a rough shape** (24 December 2026; `shapeFromAbove` in `src/life/fish/fish-model.ts`). To an eye over the water a fish is a few dots of the under-water picture, and the
    lagoon's school was 11 thousand triangles there, of the beach's 100. It has four corners round its body for eight, a third of its rings, and its tail alone of its fins.
212. **The spider lily's petals curl, and its flowers have threads** (24 December 2026; `src/world/plants/spider-lily.ts`). A petal was a strip in three flat lengths with a blunt end, and the head cut paper. It is
    a channel now in five lengths that turn back to a point, and six purple threads with orange tips stand out of each flower, as in the photographs.
213. **A tree's foot is stained brown, and the grove's roots go on under the litter** (24 December 2026; `EARTHS` in `plant-stems.ts`, `atItsFoot` in `pisonia-wood.ts`). A foot was darkened as grey is: a pale root,
    which faces the sky, then took the sky's blue and lay like cement under a trunk of wood. Earth takes more of the blue than of the red. And the grove's roots ended at the ground's own height, so
    that each stopped as a blunt stub: they run half as far again and thin out as they go down.
214. **The pale ground throws its light back up on a trunk** (24 December 2026; `offTheGround` in `bark-laying.ts`). A palm's trunk in its own shade was charcoal, and blue (33 39 45), where three photographs have 55 to 105, and never bluer than it is
    red: it had the sky's light alone. Leaves have had the sand's since 8 December (`sandsLightOnALeafInTheOpen`). A palm takes about a fifth of the lamp's light so, warm as sand is, and the wood's trees half as much, for they stand
    over litter. It measures 60 61 58. At a third it was pink.
215. **A small wave's front on the lagoon's beach comes in over a dot or two** (24 December 2026; `lagFoam` in `lagwave.glsl`). The foam was all there from one dot to the next, for a crest passes at a whole number; and the last hand's depth is drawn by the sand
    into the picture of what is under water, whose dots are two of the screen's: from the eye's height the front was a flight of steps 28 dots long. (The ocean's swash has been softened so from the first.)
216. **What lies on the ground has smooth outlines** (24 December 2026; `coverOfThings` in `terrain-declarations.glsl`). Litter, stones, low plants and the wrack are cut out of their pictures by a threshold, all or nothing: some steps off a fallen leaf was a stack of blocks, and it crawled
    as the eye went by. The cut is as wide as a dot now, by how fast the picture changes there, as a plant's leaf is cut (`smooth-edges.ts`). It costs nothing that can be measured. A thing whose rank is just under the threshold must not show as an outline of itself, so the cut reaches hardly
    below it.
217. **The spider lily is a calmer green** (24 December 2026; `tones.crinum`). In the sun its leaves were 224 254 83, neon, where five photographs' brightest are about 180 200 115. They are 190 228 75. With as much blue as the photographs have, it was teal in the shade: that blue is the sky's on a waxy
    skin, and not the leaf's.
218. **What a blind judge found worse in the night's work, mended** (24 December 2026). Fourteen pairs from the build before the night (`bd0adc8`) and the one after 217 went to a fresh judge: the new one was taken in all fourteen, four strongly, six clearly, four by a little.
    But three of the faults it named were the night's own. *The sea's sand* had lost its ripples and had "reptile-skin blotches": the ripples had been made patchy down to a seventh of themselves (187), and the grain (201) was laid over what was left at four times what it bears. They go down to a half
    now, and the grain is a hint. *A band of smeared bark* ran round the trunk in the home clearing: with its limbs beginning lower (203), a trunk had two rings nearer each other than it is thick, each tilted its own way (`bends` in `tree-frames.ts`). *The lip of the sea's edge* (192) was "a raised cord" at the feet: it
    is two thirds as wide. And the frond's midrib was "a flat orange-brown plank": it is greener, and shaded to its sides. Each had been passed by the eye that made it, on pictures chosen to show something else.
219. **The card's frames are timed six milliseconds apart** (24 December 2026; `HELD_BACK` in `tools/look/card-time.ts`). At the end of the night the new build read as 38% dearer at the break than the old one, by the tool that had passed each change by itself. It was the tool: a frame sent close behind another is charged with some of
    that one's time, and the night had made the program quicker (206), so that its frames came closer. Held six apart, every build of the night is within 3% of the first there. Read again so, the night's savings are smaller than they were first written: the leaves' shade and the near things first (174, 175) are 3 to 7%, and
    not 11, and the hidden sea (210) 22 to 29% where the hedge hides it. A figure from before this, for a change that also changed the program's own time, is to be read again before it is leant on.
220. **A cut-out's edge goes from clear to solid over a dot or two** (24 December 2026; `softenEdges` in `cut-out-mipmaps.ts`). A palm frond's leaflets before the eye had a saw's edge with black dashes along it, though their picture had been made twice as fine against just that. The graphics card finds a leaf's edge by mixing
    one dot's opacity with the next, and where it goes from clear to solid within one dot the edge follows the dots' corners, whatever their size. The opacity is blurred by 1.2 dots when the page starts, the colours left sharp. For fronds, leaves, fallen fronds and grass alike; nothing a frame, and within the noise of a start.
221. **The sea's sand wears the beach's own grains** (24 December 2026; `sandsGrain` in `ground-colour/pictures-read.glsl`). It borrowed the grain of the reef's rock, whose blotches and cracks showed as "reptile skin" and, fainter (218), as "veins like cracked plaster". It reads the dry sand's picture now: flecks and little holes. One reading more in the
    ground's shader, 1 to 3% of a frame. (Asked for only under water and near the eye, in a branch, it cost more. By the blue of the reef's own picture it was soft blobs.) *And the lip at the edge of a running sheet comes and goes along it,* where it was "a cord under cloth".
222. **Cordia's bark is a warm grey-brown** (24 December 2026; `barks.cordia` in `looks-config.ts`). Two judges running took the clearing's tree for clay: 136 140 85 in the sun, olive, where the trunks of two real trees measure 99 86 76 and 86 91 63. It is 119 115 81 there now, a little lighter than they are, for in a crown's
    shade as dark as theirs it was black.
223. **Lengths are worked out by `lengthOfSides`, not `Math.hypot`** (24 December 2026; `core/maths.ts`). The start asks for some millions of them, and `Math.hypot`, which guards against numbers no island has, takes about twice as long: 0.6 of the 8.8 seconds the program works here before the island stands. The pictures are the same dot
    for dot and nothing has moved. One file had found this before and kept a helper of its own; it uses this one now.
224. **By night the water on the sand mirrors the sea's sky, not the sky's own** (24 December 2026; `shaders/shared/sky-in-water.glsl`). "At night the water washing up on shore gets a hue slightly too purple/indigo" (Ryan). With the mirrored sky taken away the band was black, and that sky drawn alone was the band: wet sand gave the
    night's horizon back as it is, hue 232, beside a sea of 216. The sky in water leans to the sea's own blue now, on the sand and at sea by one rule (the sand's alone left streaks of indigo in the water just beyond): 221 to 222 there. Nothing by day.
225. **Every shape of a tree's wood wears the near shape's bark, and Cordia's has broad figure over its fine** (24 December 2026; `lieOfTheBark` in `lie-of-the-bark.ts`, `broad.blurred` in `bark-laying.ts`). "The bark on the clearing trees, the change is a bit too noticeable when moving closer or further" (Ryan). Two causes. Each shape measured its
    bark along its own bends, so that where a tree changed shape its bark leapt to another place: the rings of every shape now ask one lie of the bark. And that leap was the smaller part, small at the size it is played at: Cordia's grain is all a centimetre or two across, and by ten paces it had run together into plain skin, where a palm keeps its rings.
    The bark's second reading, blurred away to nothing before, is broad bark now: at 13.5 m the trunk keeps 55% of the figure it has at 3 m, where it kept 44%, and has half as much again of it. No reading more.
226. **Things stand in groups, by one rule** (24 December 2026; `gathers` in `plants-config.ts`, `isInAGroup` in `planting.ts`). Every plant and prop had asked for its spot by itself, and what comes of that is an even sprinkling: from the air "a plantation", and lilies "a planted border". A kind
    now says how many of it find spots of their own and how near one of those the rest come up; some of those founders draw far more than others, so that groups are of every size. Around a founder, and not each beside the last: chained so, forty lilies were one bed and all the driftwood two heaps. A lily in a
    group is the young of the old one, and smaller. `sizeAt` still says where a kind may grow, and is asked for every one; no kind keeps a pattern of its own beside this. Two blind rounds of ten views each, against the build before: five of ten, then, its named faults mended, eight of ten; and with the rest of that day's work in it (231 to 236), nine of ten.
227. **Palms rise in clumps and lean away from one another** (24 December 2026; `gathers` in `palms-config.ts`, `leansFrom` in `palm-spots.ts`). 78 find spots, and the rest stand one to four metres from one of those and bend out from it, to the light. Eight in ten of what stands in the salt's front may be palms, where it was four, so that they
    lean out over the beach. Young palms are many small and few large ("like a nursery"), and none stands before the hedge.
228. **Crowns run into one another only within one company** (24 December 2026; `CrownsThatMeet` in `standing-room.ts`): palms with palms and the grove's roof, Cordia with Cordia, heliotrope with heliotrope. So each of the two small trees makes thickets, one dome of leaves on several trunks, with glades between, and still none stands through a tree of another kind. A thicket is also many more rosettes within reach than the pool of near leaves holds, so that those it held were all within a stride or two and sprang open at once as one walked in: a tree's leaves take longer to grow now (`grownWithinOnATree`; one step of a fifth of a metre changed 8.8 hundredths of the picture at worst, and changes 5.5; 3.7 before there were thickets). A larger pool was no better.
229. **The last tide's line is a place** (24 December 2026; `tidesLine` in `world-config.ts`; `wrackHeaped` in `ground-colour/tide-line.glsl`). The wrack is a broken line along the ocean's shore, and not "isolated brown patches"; sticks and a few nuts lie on it. Driftwood lies along the shore in heaps with sticks and coral stones about it, no two of one shape within three metres,
    for a pair of copies side by side is seen at once. Dead bushes stand in the hedge and not before it, and no shrub stands out on the open sand by itself. The path from the beach is one pair of feet wide and goes round by 2.6 m: twice as wide, straight and swept, it was "a made path on an uninhabited islet".
230. **A far bush's ragged edge is of leaves, and a far tree has a trunk** (24 December 2026; `raggedBy` in `far-shapes.ts`, `fromAfar.trunk` in `plants-config.ts`). Across the lagoon the bushes were specks of black. The mound each stands as beyond 170 m is mottled in light clumps and dark gaps and eaten away at its outline; it was the light clumps that were eaten, so that every one had a black rim. The gaps
    are eaten now. And a pandanus beyond 200 m was a dark ball in the air: its leaves alone stood as a mound. Found by drawing one shore through a long lens from where it is seen, and set beside the plants themselves drawn from as far.
231. **The stones are carved ahead of time** (24 December 2026; `tools/rocks/`, `src/world/rocks/shapes/`, `packed-stone.ts`). Ledges were smooth lozenges, boulders balls of flat faces, karst smooth humps. A recipe is a solid now, carved on a fine grid by `node tools/rocks/carve-stones.ts` (about a minute for all thirteen; the same recipe gives the same file to the byte),
    with how much sky each corner sees baked in; its near and far shapes share one set of corners, so that far is made from near. Boulders are scooped and pitted and worn in at the foot, crags undercut; beachrock lies in beds with one long joint and another at its own slant on each side; karst has bowls open to the rain and a sill at the ground. *Seen in pictures and
    dropped:* hollows of any depth ("a cheese"), karst eaten to the ground (a row of shards), two straight joints of one width (paving stones, or an open book under water), beds evenly spaced (courses of bricks), round dark pits evenly strewn (a leopard's coat). The skin is the one picture it was, greyer, with its pits eaten into it at the start. Sand laps up a rock's foot by the ground's own
    height, and is lit there as if level: coloured only, a stone ended in a hard dark edge, as if it hung. A boulder in full sun is a little darker than the sand it lies on; as white as the sand, it was "bleached". Every second slab of a ledge is turned end for end, and a piece broken off lies the other way from its slab, for two of one shape lying alike were seen to be copies. 149 KB of the page; fewer triangles in every view. The player walks through every rock, as before: stopping at them is still to be made.
232. **No two plants of a kind are one green** (24 December 2026; `plant-health.ts`). A plant takes a cast by where it stands, 45 in a hundred of it shared with the ground it stands in, and draws no random number for it. A few ail: shrubs and creepers by about half of what was first tried, a tree by a hint alone, for at full strength one could point at "the yellow tree", an autumn in an evergreen wood. It is off all bark
    that is a mesh of its own; a shrub's stems share its leaves' mesh and take it.
233. **A leaf in the shade is not black, and a leaf is not moulded** (24 December 2026; `leaf-light.ts`, `leaf-masses.ts`, `leaf-rosettes.ts`). A bush's inner cards have dark corners, which multiplied the least light a leaf is given as well as the lamp's: near the eye that least light is raised where the corner is dark (whole at 7 m, gone by 18: raised everywhere, the hedge went flat). The hedge's leaves bend, roll and wave each its own way, their
    veins are drawn out of the photograph again, its shine is broken by the leaf's own picture, and its midrib lies on the real one. The spider lily's leaves wander, and one in seven folds over. A root rounds over and goes under the sand; it ended in a wall. Paid for: the hedge and the scrub have a furthest shape from 55 m, trees take their simpler shapes some metres sooner, and
    a tree opens its close-up shape from 10.5 m to 6.5.
234. **One bark from root to limbs** (24 December 2026; `tree-frames.ts`). A line went round every big trunk where its limbs begin, in `main` as well: "the main trunk has a hard horizontal seam where two barks meet" (a fresh judge). Two causes on the one ring: each limb wore bark of its own, laid three times round where the trunk's went five, and the trunk leans one
    way there and the limbs the other, so that the light changed at once from the sky's grey to the ground's brown. Mending the first alone left the line. A limb wears its trunk's bark on now, as many times round, and its light turns to its own lean over four of its thicknesses.
235. **Broken wood is broken, and a find lies on the sand that is drawn** (24 December 2026; `broken-palms.ts`, `dead-bush.ts`, `layOnTheSand` in `beach-finds.ts`). Stumps and fallen trunks have a rim of splinters round a rotted hollow; one stump in a few is snapped at the hip; a dead bush ends in a haze of twigs; one fallen nut in about nine is an open husk. The beach's finds stood at the height of the ground's formula, and
    the sand is drawn as triangles: 111 of 284 were a centimetre and more off it, a starfish with two arms under. They lie on the drawn triangle, and lean with it, with a faint shade of their own. The dark ring round a stone's foot is thinner (`deepened`).
236. **Four new kinds** (24 December 2026; `arrowroot.ts`, `bay-cedar.ts`, `sea-purslane.ts`, `noni.ts`), chosen for outlines and greens the island had none of: arrowroot's one wide, cut leaf on a stalk, in half shade behind the hedge; bay cedar, grey-green and with no leaf to be made out from three paces, on open sand at the hedge's front; sea purslane, a mat on red stems at the lagoon's edge;
    noni, with leaves as long as a forearm and pale fruit, in the shade inland. Two of them are food or medicine for the game. Not taken: bird's-nest fern (a rosette of straps, as the lily is, and no free photograph), Guettarda (too many triangles). A kind that never reaches its count tries every spot it is allowed: arrowroot's sixty thousand tries were 90 ms of the start, and are fourteen thousand.
237. **What is wrong only in motion is found by a tool that plays the island** (24 December 2026; `tools/look/blinks.ts`). Ryan: "search for any visual bugs only noticable in motion". Sixty frames a second are played along a path and every frame is held against the ones round it: a dot that leaves its neighbours in time and comes back has *blinked* (two surfaces that fight, an edge that crawls, sparkle), a patch that changes far more in one frame than in those near it has *jumped* (a swap of shapes, a light that steps). It shows the worst of each
    as three frames side by side. Over 36 places, creeping and walking, `main` gave 502 jumps. The numbers only say where to look: detail that streams past a walker blinks, a trunk that passes a hand from the eye jumps, and so does a bird's shadow. Three things that misled: a walk's count is no judge of twinkling (measure at a creep as well); with the clock running the moment asked for is not the one drawn; and a still taken after the clock has jumped shows the foam that
    `leftByWavesGoneBy` guesses, which is not what lies there in play.
238. **A wave whitens by its own breaking alone** (24 December 2026; `reefsWhiteLeft` in `wave-timing/wave-shape.glsl`, read by the shader and the program). The reef's white is told by how high a wave stands for the water it is in, and a wave about to break on the beach always stands high: a second before its lip a patch of white came on its green face, went green again as the wave stood up, and then it broke. In `main` too. One that will throw a lip on the beach has none of the reef's white left from
    0.8 of a stage before. Found by colouring the sea by each swell's whiteness; the two causes named first from reading were others.
239. **All that makes one stretch of a breaking wave differ from the next is laid out on the line it breaks on** (24 December 2026; `alongTheCrest` in `crest-place.glsl`). It was laid by the direction times how far the crest is from the atoll's centre, and that shrinks as the wave comes in: a quarter of the way round, at home, every patch of white, tower and lobe ran along the wave at 10 m/s, and foam on the shore flashed on and off. Each wave has a place of its own. The
    roller's patches change more slowly than the wave breaks (`ROLLER_UNEVEN_CHANGES`), or what had gone white went clear again. And a face of the crest's mesh between two waves (two directions beside one another may follow two) is told by a mark every second wave has (`held-crest.glsl`): they were white lines that came on at once along a hundred metres of the far reef.
240. **The surf's white, gone through frame by frame** (24 December 2026; `surf-cloud.vert.glsl`, `water.frag.glsl`, `water-materials.ts`). The puffs on a low bore stand where the water's shader draws its white, and no further ahead: with their own reach they were a row of pale pads on clear water. The reef's dying wave stays whole down to a lower height than a shore wave does (`REEF_WAVE_TORN`): torn like one it was a pane of glass with holes. The shore lip's splash swells from less and over
    longer, for its first burst was there from one frame to the next, a metre wide. The froth on the shore's lip is a little lower and wider than the reef's and lies further up (`SHORE_FROTH_UP`); squashed flat, as I had it for an hour, it hung under the edge as white dashes. The ruled line one dot high through every wave's white was the depth offset of the sea's own mesh, which grew with the slope, so that the back of a crest seen edge on came before the puffs: its slope factor is 0 where waves stand.
    (Moving it on the breaker's mesh, the suspect named first, changed nothing.) The white of the shore's lip begins along a soft line (`SHORE_LIP_TOP_THREADS`,
    `SHORE_LIP_TOP_PATCHY`): on a sheet half a metre long, threads that each began at a height of their own were a fringe of fur, which both judges named in both builds.
241. **No wave goes over the eye of a wader, or of a swimmer who has not dived** (24 December 2026; `liftedByWaves`, `divesOverGround` in `player-config.ts`). The water lifts him, and he sees it coming a third of a second ahead; each wave went through his head for half a second as a torn sheet. And over ground higher than 1.25 m below the sea there is no diving: one who looked down as he waded out sank and was stood up again at the next rise of the sand.
242. **Foam in a low sun, whitecaps, sparkle, and the sea from below** (24 December 2026; `foam-in-this-light.glsl`, `sky-in-water.glsl`, `water.frag.glsl`). Foam lost no light until the night took it, and before sunrise the surf glowed: a sun on the horizon leaves it 0.6. The night's lean of the mirrored sky away from indigo goes only as far as the sky is indigo, or the dusk's orange was olive in the water. A whitecap is a slim bright crest and, beside it, a wide patch of fine net with the blue in every mesh, as in the weather
    service's photographs of force 5 to 7 (it was paper cut out with scissors). Sparkles are fainter where they are rare, or they lay on a rough sea as evenly as spilt salt. Within an arm of the eye the sun is mirrored whole in each ripple and not by glitter, whose patches were white blots to a swimmer. From below the ripples are read 1.7 halvings smoother: at none the window's hem was another torn thread on every frame; at 2.5 it was calm and the blind judge saw a sheet of plastic.
243. **The clouds are walked in half as many steps** (24 December 2026; `cloud-bake.frag.glsl`, 48 by 4 where it was 64 by 6). A strip of the sky's picture is drawn afresh in every frame wherever the eye looks, and nobody had counted it: a tenth of a whole frame on this card came off. Nobody could tell the clouds apart at twice the size; at 40 by 3 their edges crumble. The panel's `clouds stand still` tells what they cost on the phone.
244. **Shadows creep** (24 December 2026; `src/sky/creeping-shadows.ts`, the fifth change in `src/core/shadow-reading.ts`). The shadows' picture was drawn afresh every third of a degree of the sun's turn, about every 35 frames, and every shadow on the island leapt at once. The one picture now holds two drawings, two bytes of depth each, written by colour mask, and a dot goes from the older to the newer as the sun turns; both are drawn from one side with what casts them leant by its height, so one reading gives
    both, and no shader reads more than it did. Standing still at dawn the worst frame's change fell from 0.63 to 0.12, by night from 0.87 to 0.04. The matrix must change at the drawing and not before: the picture of what is under water is drawn first, and lost its shadows for a frame.
245. **What comes and goes near the eye does so by degrees, and far off is the same plant** (24 December 2026; `near-instances.ts`, `dissolving.ts`, `smooth-edges.ts`, `far-shapes.ts`). A pool of near leaves was filled again every 0.2 m and its reach jumped with it: the reach now goes no faster than the eye, and leaves open over 2 m of the way. The stipple turns with the world and not with the screen, which made the tufts sparkle as the head turned. A leaf's edge is so many dots wide by a number of its kind and is handed to the card in
    whole quarters: both had gone by 2 by 2 blocks of the screen, and every edge shimmered in a turn (dots that change, turning: crowns 6.0% to 0.4%, palms 6.7% to 1.4%). Far creepers, spider lilies, bay cedar and young naupaka were other plants than the near ones, and are drawn from them.
246. **A box of wet sand ran ahead of the waves** (24 December 2026; `swash-picture.frag.glsl`; in `main` too): a wave still on its way up counted as one that had left its trace. And the lace on the sheet that runs up the sand is laid by the true metres from the shoreline: by how far behind the edge its height put it, it was drawn out into strokes. The froth at
    the front of a sheet floats, and so is drawn on no sand that is under the still sea (`FROTH_FLOATS`): a sheet sets out from below that level, and its froth on the sea's floor was seen through the water as a hard white band of large dots that ran in a metre ahead of each wave. With the sun low it is as warm as the wave's own foam, and nearly as light (`FROTH_WITH_SUN_LOW`, measured beside it): it was violet beside a cream-coloured wave.
247. **No two palms side by side are one palm** (24 December 2026; `palms-config.ts`, `palms.ts`, `palms-in-the-wind.ts`). Six forms of crown (upright and young, full, thinned by the wind, skirted with dead fronds, ...) are shared out along a clump by a golden step; trunks are slimmer, bowed or winding, each with the shadow of its own build. Leaflets hang from the rib by the world's own down. One gust and one sway move every tree, shrub, fern and tuft (`wind-in-plants.ts`), palms to 130 m and shrubs to 60: they had stood carved in
    any wind. Nothing is stretched: ribs and leaflets keep their length and turn where they join. Light is read where a leaf stands in a calm, for the shadows' picture does not know the wind.
248. **Bark in the sun, and leaves in the hand** (24 December 2026; `bark-laying.ts`, `shrubs-wood.ts`, `crowns-wood.ts`, `leaf-rosettes.ts`, `wood-joins.ts`). Pisonia's bark is cut from a trunk on Majuro; light over what the screen can show is bent down to it by each bark's own numbers (dots burnt to white at noon in the grove: 44 in a hundred, now 4). Naupaka, heliotrope, pandanus and the fern have midribs, margins and tips that hold at arm's length. Every near rosette had hovered a centimetre over its stem, for the twig ended where the cards once began;
    and twigs opened by the leaves' pool, which in a dense hedge reaches a stride, so past it every branch ended in the air as a flat-topped post. The hedge's wood stands in the shade of its leaves and takes half the light: bared,
    its twigs were straw-coloured pipes over the leaves, and a blind judge took `main`'s hedge for it. Where two limbs of a big trunk meet, bark and light run on over the join and the groove is part filled; they had been tubes pushed through one another.
249. **The tide's wrack is a picture of its own** (24 December 2026; `ground-tiles/wrack-tile.ts`, `thing-ranks.ts`, the ground's sixth layer). It had been the trees' leaves cut out on the open beach. Dead turtle grass, weed, sticks and crumbs, heaped here and nearly gone there, with an older bleached line above it in places. What lies on the ground touches its shadow, blurs to clumps far off, and has edges that no longer follow the picture's dots: a thing's rank falls over three dots and ranks go by equal ratios, so all are cut in the same middle
    part of the fall. A kind is never chosen by `fract` of a filtered reading: along the edge every dot chose for itself, a dotted white halo that twinkled. Still 13 pictures. It costs this card 4 in a hundred along the beach and 7 looking down at the wrack, and what costs it was looked for part by part and not found.
250. **The reef's corals near the eye, a turtle, and small fish** (24 December 2026; `src/world/reef/`, `src/life/turtle/`, `src/life/fish/chromis-clouds.ts`). Table corals carry branchlets, cauliflower corals are stout winding ridges, giant clams a ledged shell with a spotted mantle; the smaller of two corals in one place is left out (about a tenth). A judge's "folded paper" was the far shape, drawn from 3.2 m on: that shape was rounded and the near one reaches 4 m. Turtle grass thins out tuft by tuft at a bed's edge. One green turtle in the lagoon;
    clouds of chromis over the larger heads, each place a formula of the clock and the eye; and all of them part round the swimmer by one rule (`part-round-the-eye.ts`).
251. **Animals and prints belong to the ground they are on** (24 December 2026; `src/player/footprints.glsl`, `src/world/touch-shades/cut-from-ground.ts`, `src/life/`). A footprint is a hollow cut from the ground's own triangles that takes more or less light than level sand; it was a grey disc. Crabs stand on the drawn triangles, step sideways and throw a shade. The gulls are gone, for none live there: white terns in pairs and black noddies, which roost in the palms at dusk. By night paint goes most of the way to its own paleness (`seen-by-night.ts`):
    an eye in the dark sees how pale a thing is and no colour. Stars, sun and moon are added by what the cloud leaves clear, and no longer shine through it. A firefly is a point with a 4 cm glare; it was a ball 10 cm wide.
252. **The ground's height is worked out only as far as it counts** (24 December 2026; `island.glsl`). With all of this sitting joined, the page took 8% longer to start, in small sums that no one piece owed. The profiler showed where to win it back: the program asks for the ground's height some millions of times, and each time the whole reef was worked out, crest, grooves, notches and pass, for spots on dry land where none of it has a share. Now each zone is worked out from where it begins. The
    height and the reef's high ground are the same numbers, to the last bit, at 2.5 million spots, 2.9 times as fast on the land and in the shallows; the start is within 2% of what it was.
253. **Wood is stiff: a bough turns as one piece about its joint** (25 December 2026; `src/world/plants/boughs.ts`, `wind-in-plants.ts`, `palms-in-the-wind.ts`). Ryan: "in the wind larger thing like tree boughs, trunks, etc sway in a way that is entirly unatural resemble rubber". Every corner of a tree, wood and leaves alike, was pushed by sines that ran through space, so a bough rippled along its own length: read back from the graphics card at a medium wind, a metre of it bent by up to 77 mm and changed length by up to 173.
    Now each corner carries what turns it, in eight bytes: its bough's way and how far it is from that bough's joint, and where it lies from the end of its twig. The bough turns about its joint, square to the way it runs so that its length holds, a long one more slowly; the sprig turns about its twig's end; the leaves quiver; trunks all but stand. The leaves drawn one by one near the eye carry the same bough. A metre of bough bends by 2 to 4 mm on average. A palm's trunk is a rod held at its foot, and its crown is moved and
    tipped with its top. No triangle or draw was added. **Fronds through trunks** were mostly the dead ones: they hung by the upright whatever way the trunk leaned, and kept a living frond's arch, which brought the tip back through the trunk. A frond is held a least angle off its own trunk's line, a dead one hangs nearly straight, and one that would cross a neighbour's trunk is turned aside when the palms are planted. Of 306 dead fronds, 40 had their rib in their own trunk at a medium wind and 6 have now; through a
    neighbour's trunk went 91 and go 32 (at a full wind 84 and 53).
254. **A crest is a smooth line, and a swell is sheltered by its own direction** (25 December 2026; `sea-floor-pictures.ts`, `comesRoundTo` in `timing.glsl`, `toldOfWave` in `crest-place.glsl`). From the air a crest off the north-western reef was an S with a dark crease running on from it, thin dark lines lay on the shallows, and lone rollers broke at the horns. The bays that make a wave run along the reef (3.4 s late) were laid all round the atoll, and where a swell runs along the reef they folded its crest back on itself: they count only where the reef
    faces that swell. The arrival times are averaged over a length that goes by the swell's period, for a crest cannot turn a corner. White water spreads along a crest from 7 s after breaking, not 4. How much of a swell reaches a side of the atoll goes by how squarely that side faces it, down to 0.3 in the lee (`LEFT_IN_THE_LEE`); told by the south alone, both swells came in there at two thirds and broke in pieces. The dark lines were shading: the likeness of a breaking wave's face before a low swell in deep water, and the
    shade of white water before a wave whose white had died. Both now need a wave that stands up for its depth, or is still white. Another swell needs only its direction and period.
255. **The wind raises a chop, and not only ripples** (25 December 2026; `chop.ts`, `chopAt` in `waves.glsl`, `seaConfig.chop`). Ryan: "we simply add many small ripples which at a certain point look too coarse. In reality there would be more chop and bit less texture". Between the swells, tens of metres long, and the ripples' picture there was nothing, so a fresh wind made the sea coarser and no rougher. Eight trains of waves, 34 to 4 m long, now run through each other about the wind's way and move the sea's meshes. In a full wind the sea outside the reef is
    2.4 m high (significant height) where it was 1.5, and at the beach's foot 0.7 where it was 0.5. The chop follows the wind over 45 s, is smaller behind the reef, dies in the shallows, and most of it leaves the face of a breaking wave. Each train is let go before the mesh is too coarse to show it. The ripples hardly grow past the usual breeze (`RUFFLES_BY_FRESH_WIND`), and where the mesh has chop a whitecap stands on its crests. The program has the same sum, so a swimmer rides it; the mirror test holds the two together. The sheet that backs the sea, and the
    depth past which nothing under it is drawn, had to go deeper, for the troughs went through them as olive patches. The lagoon and the far sea are flat sheets, and have ripples and whitecaps only. The sea's nearest triangles are drawn first (`water-strip.ts`, `wave-mesh.ts`): what the crests hide is mostly not coloured, which gave back about half of what the chop cost this card.
256. **The sea's edge on the beach is never at rest** (25 December 2026; `edgeBetweenSheets` in `timing.glsl`, `swash-picture.frag.glsl`). Between two waves the edge stood at the still sea's level for half of every eleven seconds. The water a wave has brought now goes on down the sand until the next one's foot lifts it, by up to 0.4 of that wave's reach; the wind's own small waves run up at a slant every three seconds or so; and the edge itself rises and falls by two or three centimetres. The sand's shader has the edge's height as the last number of the picture's
    first row. A small wave leaves no trace: the picture has room for one older sheet's, and a small one's put out a large one's, so that a wedge of wet sand was dry from one frame to the next (found by `blinks.ts`, which must be run through the same places in the same order to meet such a moment again). And which trace is kept goes by the same number the shine sinks by (`TRACE_SINKS`); there were two.
257. **Mist lies along its crest** (25 December 2026; `surf-cloud.vert.glsl`). A puff of mist was drawn out along the crest across the view only, so over a crest that runs away from the eye the drops stood up out of the sea in slanting white rows. It is drawn out along the crest's own line, away from the eye as well.
258. **A ripple is dark or bright by which way it faces, and by nothing else** (25 December 2026; "The surface" in `water.frag.glsl`). The ripples were also shaded by their height, which drew them as grain. Now the sky's mirror is laid on the water as light: a side turned to the eye shows the water, a side turned away shows the sky. They ride the waves, go in groups with calmer water between, and in a light wind lie in gusts with slicks between.
    Three sizes were not enough: there were swells, and fine ripples on them, "a texture laid on a smooth hill". The broadest reading is twice as steep now, which gives the waves of half a metre to a few metres that carry the small ones (`RIPPLES_STEEP`; blind judges 19 of 20 for it), and the short ones are steeper (9 to 0). Tried and left out: sharper ripple crests (9 to 9), finer readings of the picture (a cross-hatch).
259. **How the sky lies on the water goes by the depth under it** (25 December 2026; `byDegrees`, `SHALLOWS_GRADED`, `SHALLOWS_MIRROR_LOWER`). Over deep water a ripple's near side passes into its far side by degrees, and the further it is turned away the more sky it holds: all far sides alike, a breeze was flat blue plates with cut edges. Over clear shallows that passage was a milky veil, so there the edge stays sharp and only the far sides differ among themselves
    (16 to 4). What shallow water mirrors is the sky's pale foot and not the deep blue a third of the way up, which lay on a turquoise floor like paint (14 to 2).
260. **The light behind a wave shows through its crest, and its face keeps one hue** (25 December 2026; `TAKEN_THROUGH_WAVE`, `SCATTERED_IN_FACE`). The photographs' crests measure OKLCH lightness 0.60 to 0.67, chroma 0.07 to 0.10, hue 156 to 191, over a body of 0.41 to 0.46. Down a face their hue stays or turns 2 to 16 degrees greener; ours turned 22 bluer in the middle, a slate band across every wave (8 to 0 without it).
261. **A face's ripples are its own: short, crisp and crossing** (25 December 2026; `FACE_RIPPLES_*`). The open sea's ripples laid on a steep face from above were combed fur, so most of them are let go there. The face's own were long, soft and all of one slant, and near the eye read as a picture stretched down the slope. *That was not stretching:* the face coloured by how far its pattern is drawn out showed none. They were only too long and too soft. Halved in length, more than
    doubled in number and in steepness (19 of 20, then 7 to 2), and the broad and the fine lean opposite ways, so that they cross (11 to 4). Calmer patches between them made no difference anyone could see.
262. **A breaking wave stands on the sea at its foot** (25 December 2026; `breaker-front.glsl`). Its front reached from its own height to the still sea's level, and wherever the wind had raised other waves it ended half a metre above the water, with the ripples smeared down the step. It ends at the sea's real level now. The chop's troughs never take more than a share of the water a swell has left, or the reef's crest stood out bare. And only what hangs over counts as a lip's
    underside: the backs of steep waves close by were flat plates of bright water.
263. **A whitecap is a heap of froth, and leaves foam only if it broke** (25 December 2026; `WHITECAP*`). White along its top and torn down its front, with the lumps, creases and grey foot of white water, it thins slowly up the wave's back, where it was cut like paper (19 to 0); what it leaves thins to a net and a film, by degrees (10 to 0: cut from a pattern at one height, it lay on the sea in pale ovals). A crest that nearly broke used to leave a scrap of net on water that had never been white (8 to 1 without it), and a swell about to break carried such scraps up its
    face. Whitecaps begin at 0.55 of the wind and shrink away towards water that has none.
    The net it leaves is drawn out along the wind to twice its length (`WHITECAP_NET_DRAWN_OUT`; 20 to 0): round, it was lace, or the sun's light on a pool's floor. *Tried, and not kept:* the white moved off the crest's top and onto its front, where photographs have it (2 to 18: on a wave with no thickness it was grey patches cut off from the crest);
    the net clotted by a finer pattern (4 to 16: small patches closed into plates); and milky water under the foam (3 to 4, and 13 that could see nothing in it: a patch of it ends with the foam, where the photographs' goes on past it).
264. **A low sun** (25 December 2026; `LOW_SUN*`). It lays a warm path from the horizon to the eye, narrow in a calm; the water under it is dark and nearly without colour, for it is lit by little light; and the far sea mirrors the low sky, where it had a blue band under a sunset (9 to 0, 10 to 0, 10 to 0). The glitter near the eye is cut to the size of the picture's dots.
265. **What a shader reads early and uses late, every dot pays for** (25 December 2026; `tools/look/shader-registers.ts`). The new sea cost this card 5 to 9% more than `main` for a whole frame. Three causes named by reading the shader were wrong. Listed by the card's own driver, the sea's largest shader held 35 numbers at once where `main`'s holds 32: the foam's patterns, some twenty, were read near the top and used at the end, and every dot carried them through the mirror and the colouring, foam or none. Each is read now where
    it is used, in the branch that needs it, by steps worked out beforehand: 28, the same picture dot for dot, and about half of the extra cost gone. Timed at two sizes, for they say different things: at a phone's size a change to the corners shows, at three times that a change to the colouring. How a breaking wave stands along its crest is likewise worked out once a frame, in a small picture (`crest-state-picture.ts`), and not by each of thirty thousand corners.
266. **How a blind judge is asked** (25 December 2026). One change to a round. Every round goes to two judges, the second with each pair turned upside down, for some take the upper picture whatever it is; the two are added up. A draw keeps what is simpler. Before a round, the trial is checked to be the trial: once that night three builds failed and the pairs were drawn from old ones of the same names, which was caught because the script said so and not by looking.
267. **The lagoon is the ocean's water, with short waves of its own** (25 December 2026; `sea/lagoon-mesh.ts`, `sea/water-tiles.ts`, `sea/far-sea.ts`; it does away with half of 129). It was a flat sheet with a colouring of its own, so a line stood across the inlet, and in a wind, when the ocean's mesh rose, one saw in between the
    two. It is a mesh now, laid by the same tiles as the wave mesh, moved by the same chop and coloured by the same lines; how much a spot is the lagoon goes by its distance from the inlet (`lagoonIsClosedIn` in `timing.glsl`), from none at 6 m to all at 50. Raw floor showed through slits for three reasons, each found by painting all water magenta and counting what was not:
    the lagoon's edge took a neighbour's reach past the seam; the shore band's corners do not fall on the lagoon's, so the two lap by 2.5 m; and the band ran on across the inlet, where there is no beach.
    *How high its waves stand was wrong at first.* Trains to 13 m long, and the ocean's reaching 75 m in, were natural to us and "open sea let in" to two fresh judges, who took the flat sheet over them (14 to 2). Two hundred metres of water raises waves four to seven metres long and a hand high (significant height 8 to 19 cm in the usual breeze, 24 at the most, by the program's copy): with those alone they took the new one (11 to 4). What still lost it a pair was foam: a net of old foam on a wave
    a hand high is a doily, so in the lagoon it is nearly gone. Few of its crests break.
    *What a sea's change can move on land:* plants keep clear of the height the sea may reach (`sea-reach.ts`). Raised round the inlet for the new waves, it took out 49 of the hedge's young and shuffled others along the ocean's beach, and no picture showed it. The water comes 9 cm up the ground there at the most, so the height is as it was, and every plant stands where it did.
268. **A wave on the shore is clear water over pale sand** (25 December 2026; `SHORE_FACE_*` in `water.frag.glsl`). Its face was coloured as the reef's is, a man's height of deep water, and in a wind stood on the pale shallows as a ruled emerald band. The floor lights it from below, the light behind it is paler, it hides less, and its ripples stand lower (15 to 0, with one pair even). The reef's faces are as they were. *Not judged blind:* the last step,
    a face 16 in a hundred darker than the water before it, without which it had no form.
269. **The wind is chosen and told in kilometres an hour** (25 December 2026; `src/sky/wind-speed.ts`, `windSpeedConfig`, `src/ui/wind-slider.ts`). Ryan: "this should be determined by the actual wind speed". The menu has a slider from 0 to 40 with the sailors' name for each speed, and `auto`. Sea, plants and sound still go by a strength from 0 to 1, which is made from the speed in one place: strength is the share of 40 km/h, to the power 0.75. That curve is set
    by Beaufort's descriptions and by a fresh helper who guessed the wind in sixteen of our pictures. Our "high" is a strong breeze of 40 km/h, and "medium" was 23: the names had promised less wind than the sea showed. The first white horses come at 18, few, and by degrees. *Beyond 40 is another sea:* its waves lengthen, where ours only steepen, and streaks of foam lie along the wind.
270. **The picture's contrast is the shaders' last step, not the browser's** (25 December 2026; `src/shaders/shared/on-the-screen.glsl`). A style sheet laid `contrast(1.07) saturate(1.14)` over the canvas, a blur lay behind the buttons and the sun's glare was mixed in by `mix-blend-mode`, even when none of it showed. None of our tools saw it, for they all time inside the page: Chrome's own trace had it put the whole screen together a second time in every frame. Now each shader that draws onto the screen
    ends in the same two sums. Above water no dot in six hundred is off by more than 5 of 255; under water the light's shafts are off by up to 4, for the old filter cut off red after they were added. The debug panel's `the browser's filter over it all` puts it back, for the phone to say what it cost.
271. **What corners read is drawn a frame ahead, and a frame changes seldom what it draws into** (25 December 2026; `crest-state-picture.ts`, `three-patches-plugin.ts`). A phone's card places one frame's corners while it still colours the last one's dots. The crest's state (265) was drawn and read by corners in the same frame, so the one had to wait for the other: a gain on this desktop, and perhaps why the phone was "a bit worse". It is drawn for the next frame now, and says how fast a crest goes on, so that the lip keeps the frame's own time however unevenly frames come
    (played with steps of 12 to 33 ms and a lost frame now and then). What is drawn into changes 7 times a frame and not 11; the depths of the picture under the sea are given up before its samples are gathered; it has two samples to a dot and not four (a judge: a tie; walking and wading, not a dot more blinks) and three smaller copies, not nine.
272. **The sea that lies behind the land is not drawn** (25 December 2026; `src/sea/behind-land.ts`). Looking back from the break, the whole lagoon and a quarter of the wave mesh were placed and thrown away: 288 draws are 213. 36,000 spots were checked by brute force and none was hidden wrongly. Near the eye the wave mesh leaves out the breaker's strip by whole triangles and no longer by `discard`, so that a card can throw away what it hides before colouring it; rocks' foam is read from a picture; and foam is worked out only where some can show (15 dots in a hundred did the work, and 1 in 500 had any).
273. **Half as much goes from corner to dot** (25 December 2026; `light-on-corners.ts`, `water-as-fog.ts`, `dissolving.ts`, `shadow-reading.ts`). A card that draws in tiles writes every corner out to memory and reads it back. In the grove that was 65 MB a frame, and is 30: the lamp's and the sky's share and not their colours, three numbers for the fog and none for plants clear of the sea, one for how far gone a thing is, three for its place in the shadows. A shrub's wood has each corner once (9,300 to 4,900 for a near hedge bush), far mounds are one mesh, grass stands in squares of 24 m, facing and picture place take 12 bytes where they took 20, and what stands whole is drawn by a shader without `discard`.
    This card shows none of it: only the phone can say. *A judge caught what no count did:* the scrub's twigs had lost their leaf scars, for a run of bark had been squeezed into the picture's faint end. *Not kept:* six trees and shrubs in their simpler shape from a little nearer (the old build won five of seven); the furthest shape for shadows beyond 25 m (at a low sun a far tree's shadow falls at one's feet).
274. **The program looks only at what can have changed** (25 December 2026; `still-group.ts`, `squares-shown.ts`, `start-shaders.ts`). Of a frame's program time three.js's own bookkeeping was half: 43,000 objects gone through, 610 tiles that never move placed afresh, and 400 attributes tied again at each frame. A square of plants is looked at once the eye has gone far enough to change it, hidden blocks are passed over, and nothing that stands still is placed again: a quarter less time standing, a sixth less walking. Shaders are asked for before the reef is laid and made ready one a frame, so that the first dive no longer waits for seven at once. *Tried in vain:* remembering each uniform's last value, a short cut for unchanged attributes, 16 and 24 m steps in what is drawn nearest first, and mending three.js's sort.
275. **three.js stays** (25 December 2026; `docs/research/engine-alternatives.md`). Ryan: "perhaps we could get more out of a lower level solution or any alternatives". The card does the same work whoever asks it, and it is the card that held the phone at the shore. For the program's time, a made-up frame of 380 draws takes three.js 0.128 1.8 to 2.4 ms here, the newest three.js 1.8 to 2.2, PlayCanvas about 2.2, Babylon.js 2.4 to 4.0, three.js's WebGPU renderer 2.6 to 3.6, and a drawing loop of our own 0.3. That loop can be written inside three.js without touching a shader, and is worth it only if the phone says that the program holds the frame. WebGPU cannot be the only way: about a quarter of Android phones lack it, and Chrome refuses it on a driver the Pixel 10 has been sent.
276. **The phone is measured by one tap** (25 December 2026; `tools/phone/README.md`, `docs/research/testing-for-phones.md`). A page plays two builds in turns at known places and says which is quicker and by how much, give or take. An estimate of the phone from counts, fitted to 22 of Ryan's readings, is off by a quarter as a rule and by two thirds at worst: not good enough to decide by, until that page has given it better readings. `on-a-lesser-phone.ts` opens the island under other phones' limits.
277. **A file has one subject, and a tidying is proved by what the machine makes of it** (25 December 2026). The ground's colouring (1,406 lines) and the sea's (3,147) are each a list of parts in order now, a file to a part with its numbers at its head. Pictures alone are a weak proof, for the card draws edges in more ways than one: the driver's own listing of each shader the same to the byte, and every number the program builds the same to the bit, are strong ones, and quicker (`shader-registers.ts`, `same-pictures.ts`).
278. **The page lets go of what it has sent, and opens itself afresh if the card is taken away** (25 December 2026; `let-go-once-sent.ts`, `lost-context.ts`). three.js keeps the program's copy of every picture and corner, to send them again should the browser take the graphics context away. Then most of our own pictures would come back empty in any case. So the copies are let go, corals' squares are made when the eye first comes near, and the page takes 337 MB where it took 531.
    When a context is lost and given back the page opens anew, with the player where he was and at the same time of day; not again within two minutes.
279. **What the program paints, the processor paints** (25 December 2026; `src/core/canvas.ts`, `the-start.md`). Twice on a crowded card two builds drew every palm without its crown. A canvas painted by the graphics card reads as nothing but noughts once the browser's graphics process has died, and nobody is told. Painted by the processor it is out of reach, and no slower. Leaves lean by under 1 of 255, and a judge had six ties in six.
    The processor lays a hair's line a little heavier: the tufts' pictures, which are made of them, came out a twentieth fuller, and a blade lying on the ground became a straight streak beside its tuft. Their line is 0.3 of a dot for that, and not 0.4, which gives what the card gave.
280. **The beach has a ground shader of its own, and near the eye the shallows are drawn after the sea** (25 December 2026; `terrain-tiles.ts`, `ground-colour/`, `sea-drawn-when.ts`). The sand above the still sea carried the sea floor's whole shader for the few dots a wave wets. A tile is now a mesh for each kind of ground near the eye and one draw beyond 60 m; the swash, the laps, the wrack, the wake, paths and soil are worked out only where there are any; and where plants
    stand ahead what lies under the still sea is drawn after the sea, which hides it. On this card a frame is 17% shorter looking inland from the beach, 11% along it, 30% wading. *Tried in vain:* stones and litter only where they lie (dearer), the player's own shadow in a strip, a reach for each rock, one shader for beach and dry land.
281. **A plant is asked for by a ball of its own size** (25 December 2026; `gathered-instances.ts`). It was the largest of its kind, about its foot: too wide for most, so that things out of view were drawn, and too small for the grove's trees (8 m, for trees 18 m tall), whose leaves were missing at a view's edge. The ball grows with the plant for the sway of a gust. 4 to 8% fewer corners. The view is asked with 2 degrees to spare on each side and not 4, for 4 to 10% more: while the eye turns that is a thirtieth of the program's time, and straight on it saves as much. And a plant whose shadow falls further than 25 m from the eye casts it with its furthest shape: a fifth fewer corners in the shadows'
    picture, and two judges had ten ties and two faint votes for it.
    The grass goes in squares of 24 m, not 64, so that less of it is drawn beside the view and behind the eye. How far it is shown was measured from a square's edge, so smaller squares had cut its reach by 28 m, and a judge of the whole day saw a green patch gone from a far beach: 135 m now, and not 110.
282. **The start is in stretches** (25 December 2026; `src/core/let-the-page-answer.ts`, `docs/research/the-start.md`). The page stood still for seven seconds here, and a phone's browser offers to close a page that does. The browser now has a turn between systems, and the longest stretch is about two seconds; the whole takes no longer, and is a second less by other savings. Every listener is made after the last turn, so that nothing answers before what it works on is there. What the title might say meanwhile is Ryan's to choose.
283. **Whatever chooses between two forms of a shader is settled before the shaders are asked for** (25 December 2026; `main.ts`, `creeping-shadows.ts`). A phone's leaves were told to have hard edges after their shaders had been begun, so 14 were built again on the first walk. And the automatic quality dropped the shadows by the lamp's `castShadow`, for which three.js builds every lit shader anew, a halt of a second and more just where a phone is already slow: the island is now told that it lies beyond the shadows' picture.
284. **The page keeps the screen's samples itself where Chrome's canvas loses them** (25 December 2026; `src/core/lost-samples.ts`, `onto-the-screen.ts`). In the test browser on this desktop about one frame in thirteen had a pale thread one dot wide round every leaf, twig and trunk before the ground; from the air it tinted a whole view. Chrome leaves the four samples of a canvas's dots to the graphics driver where it can (`EXT_multisampled_render_to_texture`), and the driver may make one of the four when the card changes hands.
    When Chrome took the card in the middle of our frame to put its page together, an edge's dot became wholly the leaf's, the ground drawn after was refused there, and the colour the screen is cleared to stayed. *What found it:* an odd frame and a usual one made the same 1,674 calls, so the cause lay outside the page; a small square turning on the page brought it on; and a bare page with no three.js showed it in every frame once another canvas drew in the middle. *Not the cause:* leaves' smooth edges, blending, polygon offset, the
    picture under the sea, shaders being built. The page asks the card at the start and, where samples are lost, draws into a buffer of its own: 77 odd frames of 2,000, then none. Phones keep the canvas's way (their cards keep its samples in their own small memory), so the colour of 125 stays. The tools' browser is told to keep the samples itself (`--webgl-antialiasing-mode=explicit`), without which one build did not agree with itself.
