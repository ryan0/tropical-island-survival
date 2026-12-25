// The colour of the ground: dry and wet sand, the stones, litter and low plants that lie on it inland, footpaths,
// rock, the reef flat, what the water over it does to its colour, and the net of light that ripples throw on the
// sea floor.
//
// terrain.ts puts this block, in braces, inside three.js's Lambert fragment shader just after <color_fragment>. It
// replaces diffuseColor.rgb outright, so three.js's lighting and shadows still apply to it; and it sets netOfLight
// and shadowFilledIn, which say what the water does to the sun's light (shaders/sunlight-under-water.ts).
// The ground is coloured by one of two programs (terrain.ts). With INTO_SEA_PICTURE it is drawn for the picture of
// what is under the sea: there it finds which point the eye sees through the surface, and leaves out all that lies on
// dry land and nowhere else (loose sand's relief, stones, litter, plants, soil, paths), which the sea never stands
// over. Without it, it is drawn onto the screen.
// Needs from three.js: diffuseColor, and the ground's grit picture: the material's map, vUv, and texelColor (the map
//   already read at vUv). Only the map's green is grit: its red and blue are the slopes of the sea floor's sand
//   ripples (ground-grit.ts).
// Needs from terrain-declarations.glsl: the uniforms and the varying vGroundPosition; groundNoise, groundFbm and
//   bedAt; coverOf and litAgainstSun; and from the chunks it includes: footpathDistance (footpaths.glsl);
//   openSea and the reef's zones (island-shape/shore.glsl); lagHi, lagEx, lagExposure, lagWave, lagFoam and LW_T
//   (lagwave.glsl); the net of light's readings and lightOfNet (light-net.glsl). The shore's shape, the
//   reef's cover, the turf's broad patterns, what stands over the ground and what lies on it, it reads from
//   pictures (uShoreNow, uReefCover, uTurfPatterns, uTreeCover, and the big tiles, read through gravelTileAt,
//   litterTileAt, lowPlantsTileAt and bedAt).
// Needs the defines REEF_MAP_SPAN (the side of the square about the atoll's centre that the
//   reef's map covers), CLOUD_SHADE_SPAN_M, CAUSTICS_BRIGHTEST (caustics-texture.ts), and for each ground tile
//   its span in metres and the share of it its things cover (GRAVEL_TILE_SPAN, GRAVEL_FULL_COVER and so on),
//   the gravel's average colour (GRAVEL_AVERAGE_COLOUR), and the sea bed picture's span and the averages of
//   its four channels (SEA_BED_SPAN, SEA_BED_AVERAGES), written by terrain.ts.

// ---- Numbers to retune ----
// (heights are metres above still sea level, depths metres of water, distances metres from the camera)

// Beyond this depth the sea floor is plain sand: it is only ever seen dimly, through the water or when diving.
const float PLAIN_FLOOR_DEPTH = 8.6;
const vec3 PLAIN_FLOOR_SAND = vec3(0.77, 0.72, 0.61);

// How strongly the light and dark of the sand's grains shows, at the feet.
const float GRAINS_SHOW = 2.0;
// How much of that goes where the swash has washed the sand flat: the picture has small dents too, and on wet sand, which has
// none, they were a scatter of rice.
const float GRAINS_WASHED_FLAT = 0.85;
// (The grit's picture, whose dots are 14 mm, goes where a dot of the screen is this much of the ground (m) and less: drawn
// larger than it is, its dots were soft smears, and the sand at the feet was plaster.)
const vec2 GRIT_FROM = vec2(0.001, 0.005);
// The crumbs of coral and shell among them: what each kind's colour is to the sand's, how light the grit is (from its average)
// where they turn from pale to dark, and from dark to pink; and how much of the sand they cover by their picture's own reading.
const vec3 PALE_CRUMB = vec3(1.13, 1.12, 1.1);
const vec3 DARK_CRUMB = vec3(0.8, 0.76, 0.7);
const vec3 PINK_CRUMB = vec3(0.98, 0.78, 0.7);
const vec2 DARK_FROM = vec2(-0.05, 0.0);
const vec2 PINK_FROM = vec2(0.06, 0.1);
const float CRUMBS_COVER = 2.0;
// The relief of loose dry sand (ground-tiles/sand-tile.ts), each as a share of the picture's own slopes: its scuffs and
// dents where the sand is least trodden and where it is most; its grains, the same picture as many times finer as the
// rock's; the beach's rolls, the same picture laid this many metres across, turned its own way; and the ripples the
// wind leaves where nobody has walked, which are the picture of the sea floor's.
const vec2 SCUFFS = vec2(0.45, 1.05);
// (the grains at the hand, and where one is less than a dot of the screen: between which lengths of ground to a dot, m, they go
// from the one to the other. As strong everywhere, they flickered as the eye crept)
const vec2 SAND_GRAINS = vec2(1.3, 0.35);
const vec2 SAND_GRAINS_BETWEEN = vec2(0.0006, 0.0028);
const float SAND_ROLLS = 0.4;
const float SAND_ROLLS_SPAN = 21.0;
// (and read from its mipmaps, so many steps down: laid so large a scuff's crisp wall was a giant's)
const float SAND_ROLLS_SOFTER = 3.0;
const float WIND_RIPPLES = 0.26;
// The way the wind's ripples march: nearly the wind's own.
const vec2 WIND_RIPPLES_MARCH = vec2(0.94, 0.34);
// Loose sand's colour is multiplied by this: it is as white as the photographs' sunlit beaches (226 of 255), and any
// whiter its lit slopes would be cut off at white, and it would lie flat again at noon.
const float LOOSE_SAND_PALENESS = 0.94;
// Inland there is this much of it: trodden sand among the trees lies flatter than a beach.
const float INLAND_RELIEF = 0.7;
// The lowest sun it is lit by, as the upward part of the unit vector towards it: lower, every grain would be black on
// one side.
const float LOWEST_SUN_ON_SAND = 0.26;
// Between these heights of the sun (as above) its relief is softened by so much, and no slope loses or gains more of
// the sun's light than this.
const vec2 LOW_SUN = vec2(0.28, 0.5);
const float LOW_SUN_SOFTENS = 0.2;
const float DARKEST_PIT = -0.72;
const float DARKEST_PIT_IN_LOW_SUN = -0.42;
const float BRIGHTEST_IN_LOW_SUN = 0.3;
// What the sky's light alone shows of it, sun or no sun: the sky is lighter on the sun's side, and a hollow sees less of
// it than the level sand does.
const float SKY_FROM_SUNS_SIDE = 0.16;
const float HOLLOW_SEES_LESS_SKY = 0.13;

// The wrack along the tide's line shows this near the eye (m).
const float WRACK_WITHIN = 130.0;
// Its picture is laid where the ground is lower than this, give or take half the second number (m).
const float WRACK_BELOW = 1.3;
const float WRACK_EDGE_WANDERS = 0.4;
const float WRACK_CLUMPS_BY_GRIT = 1.6;
// How often the kinds of the beach's bits, bleached, grey and pink, change places: so many times over a pattern's whole rise.
const float BITS_KINDS = 7.0;
// It is read so many steps down its mipmaps: its finest crumbs are one dot of the screen two steps away, and flickered as the eye
// crept.
const float WRACK_SOFTER = 0.8;

// The highest a lagoon wave can run up the sand, as a height.
const float LAGOON_RUN_UP = 0.42;
// The band of heights that the water's edge wets: from this far under the still sea (and as much lower again as
// the lagoon's waves stand high) to this far above it. Below it nothing that the wet sand, the swash's lines and
// the lagoon's film and foam add is anything but exactly nothing, and above it likewise: change these only with
// the numbers in "Wet sand towards the water", which they bound.
const float WETTED_FROM = -0.4;
const float WETTED_TO = 1.0;
// The beach's loose dry sand lies no higher than this.
const float LOOSE_SAND_TO = 2.1;

// The share of the light left where the clouds let no sunlight through.
const float CLOUD_SHADOW_LIGHT = 0.45;

// How much of the net of light that ripples throw on the sea floor (light-net.glsl) there is out on the ocean's
// reef, against the middle of the lagoon.
const float NET_ON_OUTER_REEF = 0.45;
// How far a shadow on ground as bright as white is filled in by the light the ground round it throws back (sand
// is about 0.85 as bright, and turf 0.4).
const float GROUND_FILLS_SHADOWS = 0.5;

// The colours of the ground.
// (The sand is kept well under 1: in full sun the lighting multiplies it by about 1.3, and sand that clips to pure
// white shows no relief.)
const vec3 WARM_SAND = vec3(0.722, 0.715, 0.703);
const vec3 GREY_SAND = vec3(0.706, 0.71, 0.712);
// Inland the sand is a shade greyer than the beach's, for the dust of old leaves (the sand's colour is multiplied
// by this); and in deep shade, where what falls rots where it lies, it and the litter are darker and browner.
// (Half as much greyer as it was, 7 December 2026: five critics of the ground running called the inland sand
// "concrete", and measured in the clearing it was 190 191 175 where the photographs' grove floors and beaches are
// 198 to 238.)
const vec3 GROVE_SAND = vec3(0.955, 0.95, 0.94);
const vec3 DEEP_SHADE_STAIN = vec3(0.80, 0.76, 0.70);
// And where several crowns close overhead, years of leaves deep, the sand that shows between them is stained by them: as
// clean as the open sand, it was cut-outs of white paper on a brown carpet. (Not under a palm by itself, where the
// photographs have white sand among the fronds.)
const vec3 SAND_AMONG_LITTER = vec3(0.72, 0.665, 0.59);
const vec2 CROWNS_CLOSE = vec2(0.45, 0.95);
const vec3 UNDER_A_SHRUB = vec3(0.46, 0.47, 0.45);
// Soil. Where litter has lain and rotted longest the sand has turned to a dark crumb of humus (measured on the
// humus-stained sand at Fakarava: a fifth to two fifths as light as the clean sand beside it, and nearly grey).
// It gathers by how much of a crown is overhead, how deep the shade is and how lush the ground (the three shares),
// and comes in between two values of their sum with the land's patchiness, so that it lies in patches a few
// steps across and most of the islet has none.
const vec3 SOIL = vec3(0.27, 0.24, 0.20);
// (a stone that lies in it is stained by it: its colour is multiplied by this)
const vec3 STONE_IN_SOIL = vec3(0.72, 0.69, 0.64);
const vec3 SOIL_GATHERS = vec3(0.3, 0.4, 0.3);
const vec2 SOIL_BETWEEN = vec2(0.45, 0.8);
// (And from where to where in what makes it there may be any: where the broad pattern alone had it gather, on clean sand with
// nothing over it to shed a leaf, it was a puddle.)
const vec2 SOIL_NEEDS = vec2(0.12, 0.26);
// Litter that has lain in the open bleaches to straw and silver (its colour is multiplied by this).
const vec3 BLEACHED_LITTER = vec3(1.14, 1.16, 1.18);
// A path is sand trodden smooth and clean, a little paler than the grove's: the grove's sand is multiplied by this on it.
// (As gravel like the ground round it, a path could not be told from a bank of gravel.)
const vec3 PATH_SAND = vec3(1.04, 1.04, 1.045);
// It is a pair of feet wide: bare within the first of these of its middle and as the ground beside it by the second (m); and
// litter and plants thin towards it over so much. (Twice as wide, and swept, it was "a made path on an uninhabited islet".)
const vec2 PATH_WIDE = vec2(0.15, 0.55);
const vec2 PATH_CLEARS = vec2(0.35, 1.1);
// How far its edge crumbles, by the ground's fine noise (m); and how much of a path is left where it is most grown over.
const float PATHS_EDGE_CRUMBLES = 1.5;
const float LEAST_WORN = 0.35;
// (Trodden unevenly: pale where feet have it clean, greyer where dust and grit gather, over a step or two and over a
// hand's breadth, by so much either way. All of one shade it was "a poured floor".)
const float PATH_TRODDEN_UNEVENLY = 0.2;
// In a tree's shade a hollow or a stone has this much of the light side and dark side the sun gives it: the sky is
// lighter on one side than another, too, but not by much.
const float RELIEF_IN_SHADE = 0.25;
// What litter a path has beside the ground next to it: the few leaves that have fallen since it was last walked.
const float LITTER_ON_PATH = 0.45;
// And below the height where the picture is the sea's wrack, which is all it can be there: a few sticks, and no heaps of weed.
const float LITTER_AMONG_WRACK = 0.35;
// The pictures' own colours are multiplied by these, to bring each to what the photographs measure with the game's
// light on it (docs/LOOK.md, "Colour, measured"): the gravel a grey with next to no colour in it (the sun's
// light warms it), the litter a greyer straw.
// (Warmed on 22 December 2026: a grey with none in it was asphalt wherever the sky lit it and not the sun, where
// real coral gravel, which is bits of the same coral as the sand, is a warm grey in shade too.)
const vec3 GRAVEL_TINT = vec3(1.02, 1.0, 0.955);
// (A stone lying by itself on sand is bleached nearly as pale as the sand: it is a bank of them that is grey.
// As dark as the bank's, a scatter of stones on white sand was a leopard's coat.)
const vec3 LONE_STONE_TINT = vec3(0.95, 0.94, 0.925);
const vec3 LITTER_TINT = vec3(0.99, 0.975, 0.94);
const vec3 ROCK_GREY = vec3(0.46, 0.44, 0.39);
// Living coral's cover, painted on the rock by the reef's map: from this much of it to this much the paint comes in;
// what the rock's colour is multiplied by under dark cover, under pale cover and where it is bare; and it is let go
// between these distances from the eye (m).
const vec2 CORAL_COVERS = vec2(0.16, 0.46);
const vec3 DARK_COVER = vec3(0.38, 0.41, 0.34);
const vec3 PALE_COVER = vec3(1.0, 0.92, 0.66);
const vec3 BARE_ROCK = vec3(1.22, 1.19, 1.15);
const vec2 MOTTLED_WITHIN = vec2(160.0, 420.0);
// And the rock coral brings with it where it grows out over sand: from this much cover to this much, and how much of
// the floor is then rock.
const vec3 CORALS_ROCK = vec3(0.3, 0.6, 0.8);
// A groove's sand is choked where the pattern is over the first of these, wholly at the second.
const vec2 GROOVES_CHOKED = vec2(0.5, 0.66);
// Turtle grass: the depths it is looked for at (m, a little past where it is placed: sea-plants-config.ts); how far the
// noise shifts where its beds are read, by broad stretches and by clumps (m); its canopy seen from off it, where green
// and where old and brown (both darker than rock); how much of that there is among the leaves; and from how far (m).
const vec2 GRASS_DEPTHS = vec2(0.6, 5.2);
const vec2 GRASS_STRAYS = vec2(4.0, 1.6);
const vec3 GREEN_CANOPY = vec3(0.195, 0.205, 0.088);
const vec3 BROWN_CANOPY = vec3(0.19, 0.14, 0.07);
const float BED_AMONG_LEAVES = 0.2;
const vec2 BED_FROM_AFAR = vec2(5.0, 14.0);
// (for an eye above the sea the leaves are gone sooner, so all of it is that much nearer: sea-plants-config.ts)
const float BED_FROM_ABOVE_SEA = 0.5;
// How far astray the reef's outline is read, by broad stretches and by clumps (m).
const vec2 REEF_STRAYS = vec2(12.0, 6.0);
// The old reef round a coral head begins where the water is this deep, and is all there by the second depth (m).
const vec2 OLD_REEF_BELOW = vec2(0.45, 1.3);

// What lies on the ground (ground-tiles.ts), each as an amount from 0, none, to 1, as thick as its picture was
// painted. The pictures' single things show within the first distance and have blurred to an average by the second.
const vec2 THINGS_SHOW_WITHIN = vec2(9.0, 30.0);
// (and between these lengths of ground to a dot, along its longer way (m), they go this far towards it)
const vec2 THINGS_BLUR_BETWEEN = vec2(0.02, 0.12);
const float THINGS_BLUR = 0.75;
// The land's cover comes in between these heights of the plants' wandering edge (metres above the sea).
const vec2 INLAND_BETWEEN = vec2(1.74, 1.84);
// Stones: in a bank of gravel inland; in the band of rubble at the back of the beach. There are none on a path.
// (There is no scatter of single stones from this picture between the banks: flat as they are, each was a grey ghost
// or a white chip. The bits on open sand are the loose sand's own, which stand up from it: sand-tile.ts.)
const vec2 STONES = vec2(0.97, 0.9);
// (At a bank's edge, where they lie one by one, their shadow is this share of the bank's.)
const float LONE_STONES_SHADOW = 0.65;
// How round a stone stands in the sun: how strongly its picture's own light and dark say so, and the most either side takes or
// gives; and how deep the pores of dead coral show in it, near the eye.
const float STONES_ROUND = 1.0;
const float STONES_FAR_SIDE = 0.38;
const float STONES_SUNLIT_SIDE = 0.1;
const float STONES_PORES = 3.0;
// (Towards a bank's edge they thin out in clusters, by the crumb of the ground: how far it takes them up and down.
// Thinned by the bank's own broad pattern alone, a bank was one rounded patch with an edge a hand wide.)
const float STONES_GATHER = 0.7;
// The band of rubble at the back of the beach comes in between these values of its broad pattern: far apart, so that
// it runs out into the sand over a couple of steps.
const vec2 RUBBLE_BAND = vec2(0.4, 0.7);
// A bank of gravel comes in between these values of the land's broad pattern (-1 to 1): the higher, the less of
// the islet is gravel and the more of it sand.
const vec2 GRAVEL_BANKS = vec2(0.0, 0.45);
// In a whole bed of gravel a stone's rank stands for its height: how strongly that is shaded against the sun.
const float BED_RELIEF = 0.7;
// Litter: along the back of the beach; everywhere inland; more under a crown. (Under a crown the three came to
// all there is, and a grove's floor was one even brown: short of that, the land's patchiness leaves gaps where
// the grey ground shows.)
const vec3 LITTER = vec3(0.1, 0.22, 0.6);
// (and more of it where it has made soil)
const float LITTER_ON_SOIL = 0.2;
// (and how far its drifts take it up and down)
const float LITTER_DRIFTS = 0.7;
// On open sand it is gathered: less than the first of these is none, and from the second it lies as thickly as
// inland. (Few things to a stride and evenly over the whole beach, they were "cut-outs scattered on white"; the
// photographs' beaches are bare sand with a drift of it here and there.)
const vec2 LITTER_GATHERS = vec2(0.22, 0.5);
// And what has lain there longest is bleached: its colour is this far on its way to the sand's.
const float LITTER_PALES_IN_THE_OPEN = 0.3;
// The wrack the sea leaves along the tide line: how thickly, at most.
const float WRACK = 0.86;
// It lies in a narrow broken line of heaps, with a few loose things about them: how much of the drift line's middle
// and of a stretch a spot must be in for any, and for all of it.
const vec2 WRACK_HEAPS = vec2(0.3, 0.98);
// (its line is this many times narrower than the drift's, squared, where there is least of it and where there is most)
const vec2 WRACK_WIDTHS = vec2(3.0, 0.5);
// From where to where in the pattern it goes from least to most, how much of it the lagoon leaves to the ocean, and what is
// left of it where there is least.
const vec2 WRACK_HEAPED = vec2(0.32, 0.68);
const float WRACK_ON_LAGOON = 0.68;
const float WRACK_LEAST = 0.68;
// An older tide's line: so many of the drift line's widths above it, wandering by so many, so many times narrower; how much
// of it there is to the new, what the sun has done to its colour, and in which part of the pattern any is left.
const float OLDER_WRACK_ABOVE = 1.9;
const float OLDER_WRACK_WANDERS = 1.6;
const float OLDER_WRACK_NARROWER = 1.7;
const float OLDER_WRACK = 0.85;
const vec3 OLDER_WRACK_BLEACHED = vec3(1.4, 1.45, 1.45);
const vec2 OLDER_WRACK_WHERE = vec2(0.36, 0.56);
// The loose bits about the lines and between them, at most.
const float WRACK_STRAYS = 0.36;
// How high it stands (cm), how strongly its things and their shadows are shaded, and its lumps against that.
const float WRACK_STANDS = 0.4;
const float WRACK_SHADOWS = 1.5;
const float WRACK_RELIEF = 2.4;
// Bits of coral and shell on the open beach, from the loose sand's picture: what share of them shows anywhere, and
// how much more along the line of the last high tide. (They come and go in stretches.) And their colours.
const vec2 BEACH_BITS = vec2(0.3, 0.6);
const vec3 BLEACHED_BIT = vec3(0.79, 0.775, 0.74);
const vec3 GREY_BIT = vec3(0.55, 0.535, 0.51);
const vec3 PINK_BIT = vec3(0.74, 0.62, 0.56);
// Low plants inland: on middling ground; more where it is lush; a little more at a shrub's foot; and fewer by
// this under its low roof. (Much more at a shrub's foot, the ground between a hedge's bushes was all foot: "a
// bright green lawn", where a hedge stands on sand and its own dead leaves.)
const vec3 LOW_PLANTS = vec3(-0.05, 1.1, 0.18);
const float LOW_PLANTS_UNDER_A_SHRUB = -0.5;
// They grow as mats with bare sand between: there are none where that sum is under the first number and a
// whole mat where it is over the second. (Shown by the sum itself, most of the land had a few leaves of each
// plant and no plant: confetti.)
const vec2 LOW_PLANTS_IN_MATS = vec2(0.52, 0.74);
// The thickest a mat grows inland, as a share of the tile's plants: the sand shows through the thickest. (All of
// them, a mat was a carpet from edge to edge: "a lawn".)
const float THICKEST_MAT = 0.8;
// How high stones and litter stand off the ground, in centimetres, for the shadows they throw; and the lowest
// sun those are worked out for (the upward part of the unit vector towards it): lower, they would be endless.
const float RUBBLE_STANDS = 2.5;
// (on the land by less than their thickness, for they are round: the shadow starts under the stone's own side. By
// all of it, each stone had a whole grey copy of itself lying free beside it, and a bank's edge was grey shards.)
const float STONES_STAND = 1.1;
// (the litter by half a centimetre: by more, a leaf seen from a crouch lay over "an offset grey drop-shadow" of
// itself, as a sticker does)
const float LITTER_STANDS = 0.5;
// (What lies on the sand touches its shadow. So the shadow of a leaf or a straw is never moved further from it than this, m,
// however low the sun: moved further than a straw is thick, it lay beside it with bright sand between, and the straw hovered.)
const float LYING_SHADOWS_REACH = 0.006;
// (and only where the ground's fine noise is over the first of these, fully where it is over the second: about half
// of the litter's edges)
const vec2 LITTER_CURLS = vec2(0.42, 0.6);
const float LOWEST_SUN_FOR_SHADOWS = 0.3;

// The sea floor.
// A reef's edge, in the lagoon's broad pattern: rock comes in between these two values of it; and its skirt, where
// rubble lies and nothing burrows, reaches this much of the pattern further out.
const vec2 REEF_EDGE = vec2(0.5, 0.66);
const float REEFS_SKIRT = 0.16;
// Even solid reef keeps sand in its deepest holes: the most of a floor that is rock. And the most that is rock
// where the pavement shows through the sand of the ocean reef's shallows.
const float MOST_OF_A_REEF_IS_ROCK = 0.94;
const float PAVEMENT_SHOWS = 0.42;
// Sand lies on ground more nearly level than the second number, and none on ground less level than the first (the
// upward part of the ground's normal, from the reef's cover picture: 0.87 is a slope of 30 degrees, 0.71 of
// 45): anywhere, and on the ocean reef's seaward slope, which is reef rock unless it is a terrace.
const vec2 SAND_LIES_ON_SLOPES = vec2(0.74, 0.9);
const vec2 SAND_LIES_ON_FORE_REEF = vec2(0.93, 0.985);
// A patch reef in the lagoon begins between these depths (m) off the beach of an islet that stands on it.
const vec2 CLEAR_OF_ISLETS_BEACH = vec2(0.9, 2.2);
// (and how far that wanders, in metres of depth, from one stretch of the islet's shore to the next)
const float ISLETS_REEF_WANDERS = 3.6;
// The rock: how strongly its slopes are lit and shaded against the sun; how far along the ramp of its cover
// (shaders/shared/reef-rock.glsl) the crest's rock is moved (it is paler and pinker), and how far one stretch of reef
// differs from the next; and how dark the sand lies at its foot.
// (SAND_SHADED_AT_ROCK is below the three KIND numbers.)
// Its grain close to: the same picture read this many times finer, and how strongly that shows.
const float GRAIN_FINER = 5.3;
const float ROCK_GRAIN = 0.818;
const float ROCK_RELIEF = 2.2;
const float KIND_ON_CREST = 0.2;
const float KIND_VARIES = 0.3;
// (and how far back along it the lagoon's rock is moved: in still water little of the pink crust grows, and the
// rock lies under turf and silt)
const float KIND_IN_LAGOON = 0.12;
// (and how far it wanders along the ramp over a few metres)
const float KIND_WANDERS = 0.7;
const float SAND_SHADED_AT_ROCK = 0.22;
// The lowest of the rock that stands out of the sand is dusted with it: up to so far over the sand's level (of the
// picture's heights), so much of it at most, and how far the rock's grain breaks that up into drifts and specks.
const vec3 SAND_ON_ROCK = vec3(0.2, 0.7, 0.1);
// (From far off a reef is this much rock and the rest the sand in its holes and gutters, which the eye no longer
// picks out: it lightens the whole.)
const float ROCK_FROM_AFAR = 0.8;
// (and its edge from afar is cut between these two values of the share of rock, with the noise added)
const vec2 REEFS_EDGE_FROM_AFAR = vec2(0.36, 0.6);
// How far the level the sand lies at in the rock wanders over a few metres, as a share of the floor.
const float LEVEL_WANDERS = 1.1;
// The sea bed's picture is read again this far towards the sun (m), for its slopes; and its own marks show
// within the first distance of the eye and have faded to its averages by the second (m).
const float SLOPE_READ_OVER = 0.03;
const vec2 SEA_BED_SHOWS_WITHIN = vec2(14.0, 46.0);
// Rubble: the stones' picture is laid at this scale below this depth (m). How thickly it lies in a bank behind
// the crest. And what colour it is multiplied by where it lies thick: it is grey-brown there under a fuzz of
// algae, where a lone piece is bleached.
const float RUBBLE_SCALE = 0.7;
const float RUBBLE_BELOW = 0.12;
const float RUBBLE_BANKS = 1.0;
// (the apron of rubble at a rock's foot: this share of the floor at most, next under the level the sand lies at)
const float RUBBLE_APRON = 0.14;
// (and how strongly the rock's grain marks each piece)
const float RUBBLE_GRAIN = 0.8;
// (a piece throws less of a shadow under water, where the light comes from all round: this much of the land's)
const float RUBBLE_SHADOWS = 0.8;
const vec3 OVERGROWN_RUBBLE = vec3(1.06, 1.03, 0.95);
// Lived-in sand: its humps and pits come in between these depths (m); how strongly their slopes are lit and
// shaded; and how far the sand's lightness wanders from stretch to stretch.
const vec2 LIVED_IN_BELOW = vec2(1.1, 2.4);
const float SAND_RELIEF = 3.0;
const float SAND_VARIES = 0.1;
// The film of algae on sand that is left alone: it comes in between these values of its broad pattern, and the
// sand's colour is multiplied by this under it.
const vec2 FILM_BETWEEN = vec2(0.46, 0.64);
const vec3 FILM_ON_SAND = vec3(0.86, 0.83, 0.74);
// (even where it grows thickest it is blotches with clean sand between: the most of the sand it covers)
const float MOST_FILM = 0.62;
// (Its blotches: the sea bed's painted patchwork shows as film where it is under the first number plus the
// second times how much film grows, and their edges are as soft as the third. Even at its most it is dark
// blotches on pale sand: with the sand left only as holes in it, it was a soldier's camouflage.)
const vec3 FILM_BLOTCHES = vec3(0.06, 0.22, 0.14);
// (how far the fine grain's height and its light and dark break them into tufts)
const vec2 FILMS_TUFTS = vec2(0.6, 0.7);
// The sea's sand has the beach's own grains, flecks and little holes, by so much light and dark. (By the rock's grain it had
// "reptile-skin blotches", then "thin dark veins like cracked plaster".)
const float SEA_SANDS_GRAIN = 0.55;
// (The rock's grain has its cracks in it, which are its darkest: the film on the sand takes none darker than this.)
const float GRAIN_WITHOUT_CRACKS = 0.09;

// A film of water is not as bright a mirror as still water: so much of the sky at its edge comes off it.
const float SKY_IN_WET_SAND = 0.92;
// Between these depths (metres) the sea's floor goes from the colour of wet sand to its own.
const vec2 SOAKED_SAND = vec2(0.2, 1.3);
// The ripples in the sand of a shallow floor: they come in between the first two depths and are gone between
// the last two (metres of water); and how strongly a ripple is shaded by its slope towards the sun.
const vec4 RIPPLES_BETWEEN = vec4(0.25, 0.7, 2.5, 4.5);
// Their picture is laid round the atoll this many times: on the ocean's reef, in the lagoon, and round the islet
// in the lagoon's middle, which is whatever lies within this many metres of the centre (whole numbers, so that
// the picture meets itself: each makes a repeat about as long along the shore as it is across).
const vec3 RIPPLES_GO_ROUND = vec3(600.0, 200.0, 64.0);
const float RIPPLES_ROUND_ISLET_WITHIN = 45.0;
const float RIPPLE_SHADE = 0.45;
// Their lines wander along the shore, by so much of the picture's span and so many times to each round of it (which
// must come to whole numbers of times round the atoll); and they stand in patches, with sand between that has half as
// strong ones. (Every one straight and as strong as the next, from the beach to the reef, they were "even, fingerprint-like
// stripes", "corduroy over everything"; with next to none between, whole floors had lost them.)
const vec2 RIPPLES_WANDER_BY = vec2(0.1, 0.045);
const vec2 RIPPLES_WANDER = vec2(0.25, 0.625);
const vec2 RIPPLES_PATCHY = vec2(0.38, 0.62);
const vec2 RIPPLES_STRENGTH = vec2(0.5, 1.0);
// The wind's, on dry sand, lie in patches too.
const vec2 WIND_RIPPLES_PATCHY = vec2(0.4, 0.62);
// What a lone piece of dead coral's colour is multiplied by on the sea floor.
const vec3 DEAD_CORAL_TINT = vec3(1.16, 1.15, 1.11);

// ---- Where this point is ----

// The point of the ground that this dot shows. On the screen it is the one drawn here. In the picture of what is
// under the sea the ground's corners are drawn on the lines they seem to lie on, and each dot between them works
// out for itself which point the law of refraction shows along the eye's line through it
// (shaders/shared/seen-through-surface.glsl; intoSeaPicture, vPlaceFromEye and vMovedInPicture are
// sea/water-as-fog.ts's).
vec3 groundPoint = vGroundPosition;
// (the way this dot's flat piece of the ground faces: worked out here, before any branch)
#ifdef CAN_MEASURE_ACROSS_A_PIXEL
vec3 pieceFaces = cross(dFdx(vGroundPosition), dFdy(vGroundPosition));
pieceFaces *= (pieceFaces.y < 0.0 ? -1.0 : 1.0) * inversesqrt(max(dot(pieceFaces, pieceFaces), 1e-24));
#else
vec3 pieceFaces = vec3(0.0, 1.0, 0.0);
#endif
#ifdef INTO_SEA_PICTURE
if (uGroundSeenDotByDot > 0.5) {
  float raisingLevel = uCameraPosition.y - intoSeaPicture.w;
  float under = raisingLevel - vGroundPosition.y;
  // (by as much of the moving as the corners were given: none out of the sea, less and less in the deep)
  float moved = step(0.0, under) * (1.0 - smoothstep(NOT_RAISED_BELOW.x, NOT_RAISED_BELOW.y, under));
  // (the eye's line through this dot, turned from the eye's own axes into the world's)
  vec3 eyesLine = normalize((vec4(vPlaceFromEye.xyz + vMovedInPicture, 0.0) * viewMatrix).xyz);
  vec3 seenAt = seenThroughSurface(uCameraPosition, eyesLine, raisingLevel, vGroundPosition, pieceFaces,
    bentLeavingSea(intoSeaPicture.z));
  groundPoint = mix(vGroundPosition, seenAt, moved);
  // (and the sun's shadow is looked up at that point, not at the triangle's)
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  groundShadowShift = directionalShadowMatrix[ 0 ] * vec4(groundPoint - vGroundPosition, 0.0);
  #endif
}
#endif
outOfShadow = getShadowMask();
// How much sun there is here to light one side of a thing and leave the other dark.
float sunOnRelief = uDaylight * mix(RELIEF_IN_SHADE, 1.0, outOfShadow);
float height = groundPoint.y;
vec2 xz = groundPoint.xz;
#ifdef ON_DRY_LAND
// (Ground that no water ever reaches, terrain.ts: all that only the sea's floor, the water's edge or the wet sand
// needs is left out of its shader.)
const float waterDepth = 0.0;
#else
float waterDepth = max(uSeaLevel - height, 0.0);
#endif
// (how much the depth changes across a pixel, for the lines of equal depth, and how much of the ground a dot shows:
// worked out here, before any branch)
#ifdef CAN_MEASURE_ACROSS_A_PIXEL
float depthAcrossPixel = max(fwidth(waterDepth), 1e-5);
groundStepX = dFdx(xz);
groundStepY = dFdy(xz);
groundInADot = max(length(groundStepX), length(groundStepY));
#endif

// (uCameraPosition, not three.js's cameraPosition: three.js does not fill that in for this kind of material, and for a long time
// every close-up detail below was faded out as if the camera stood in the middle of the lagoon)
vec3 toCamera = uCameraPosition - groundPoint;
float cameraDistance = length(toCamera);
float nearness = exp(-cameraDistance * 0.05);   // how much close-up detail shows: 1 at the camera, gone by 90 m
// (and for the pictures of what lies on the ground: 0 where their single things show, 1 where they have blurred)
float farOff = smoothstep(THINGS_SHOW_WITHIN.x, THINGS_SHOW_WITHIN.y, cameraDistance);
// (and on land for the most part where a dot takes in several of them, however near: cut out of their pictures there, they
// blinked as the eye went by)
float thingsBlur = max(farOff, THINGS_BLUR * smoothstep(THINGS_BLUR_BETWEEN.x, THINGS_BLUR_BETWEEN.y, groundInADot));

// Which side of the land this is: lagoonSide is 1 on the lagoon's side (still water, no surf), 0 on the ocean's.
// (The shore's shape in this direction is read from its picture, which the water's shader reads too: the ocean
// shoreline's distance from the centre, the reef's share of its full width, the land's width.)
float directionFromCentre = atan(xz.y, xz.x);
float roundTheShore = directionFromCentre / FULL_TURN + 0.5;
vec4 shoreRound = texture2D(uShoreNow, vec2(roundTheShore, SWASH_ROW_OF_SHORE));
float shoreRadius = shoreRound.r + SHORE_ROUND_FROM;
float landWidth = shoreRound.b;
float metresOffshore = length(xz) - shoreRadius;   // outside the ocean beach line (negative inland)
float lagoonSide = 1.0 - smoothstep(-0.7, -0.4, metresOffshore / landWidth);

vec2 towardsSun = normalize(uSunDirection.xz + 1e-4);

// ---- The net of light, and the grit ----

// The net of light that ripples throw on the sea floor (light-net.glsl, which the rocks and the coral share). The
// same readings give the lace of the foam on the lagoon's sand. (Read here, before any branch:
// docs/DEVICE_NOTES.md.)
#ifndef ON_DRY_LAND
vec2 lightNetUv = lightNetUvAt(xz, uTime);
vec4 smallWaves = texture2D(uDetail, smallWavesUvAt(lightNetUv, uTime));
vec2 lightNetWobble = netWobbleOf(smallWaves);
#endif
// Grit: the ground's speckle picture (the material's own map, which three.js has already read into texelColor).
// Everything below replaces the colour outright, so the speckle is put back at the end; it fades out with distance.
// It is read twice: grain close up (a dot is 1.4 cm), and the same picture four times larger for mottling further
// off.
float fineGrit = (texelColor.g - uGritAverage) * exp(-cameraDistance * 0.02) * smoothstep(GRIT_FROM.x, GRIT_FROM.y, groundInADot);
float broadGrit = texture2D(map, vUv * 0.23 + 0.37).g - uGritAverage;
float coarseGrit = broadGrit * 0.10 * exp(-cameraDistance * 0.006);

// What lies on the ground, from its pictures (ground-tiles.ts). They have mipmaps, so they are read here, before
// any branch. Each is laid at an angle of its own, so that the three never repeat together.
vec2 onGround = xz;
// (Under the sea the picture of stones is the reef's rubble, laid finer: broken coral is small lumps and sticks,
// packed close, where a storm beach has cobbles. The two scales meet a little under the waterline, where
// neither shows.)
float asRubble = mix(1.0, RUBBLE_SCALE, step(RUBBLE_BELOW, waterDepth));
vec4 gravelTile = gravelTileAt(onGround / (GRAVEL_TILE_SPAN * asRubble), 0.0);
float gravelInADot = howFastItChanges(gravelTile);
#ifndef INTO_SEA_PICTURE
// (Up to the top of the last tide's line, an edge that wanders, it is what the sea leaves; above it, what the trees drop.)
bool isWrack = height + WRACK_EDGE_WANDERS * broadGrit < WRACK_BELOW;
float litterSpan = isWrack ? WRACK_TILE_SPAN : LITTER_TILE_SPAN;
vec4 litterTile = litterTileAt(
  vec2(onGround.x * 0.8 - onGround.y * 0.6, onGround.x * 0.6 + onGround.y * 0.8) / litterSpan, isWrack, isWrack ? WRACK_SOFTER : 0.0);
float litterInADot = howFastItChanges(litterTile);
vec4 lowPlantsTile = lowPlantsTileAt(
  vec2(onGround.x * 0.6 + onGround.y * 0.8, onGround.y * 0.6 - onGround.x * 0.8) / LOW_PLANTS_TILE_SPAN + 0.37);
float lowPlantsInADot = howFastItChanges(lowPlantsTile);
#endif
// (The stones and the litter are read once more, a shadow's length towards the sun: a thing that stands a
// finger's breadth off the ground throws a shadow behind it and catches the light on its sunward edge, and
// without that a painted stone is a stain. The shadow is longer the lower the sun.)
vec2 shadowOfACentimetre = 0.01 * uSunDirection.xz / max(uSunDirection.y, LOWEST_SUN_FOR_SHADOWS);
vec2 stonesSunward = onGround + shadowOfACentimetre * mix(STONES_STAND, RUBBLE_STANDS * RUBBLE_SCALE, step(RUBBLE_BELOW, waterDepth));
vec4 gravelTileSunward = gravelTileAt(stonesSunward / (GRAVEL_TILE_SPAN * asRubble),
  SHADOWS_SOFTER * (1.0 - step(RUBBLE_BELOW, waterDepth)));
// The sea bed's own picture (sea-bed/sea-bed-picture.ts): the reef's hard floor, as its light and dark, what covers
// it and how high it stands, and the humps and pits of sand that is lived in. It is read once more a little
// towards the sun, for the slope of each: what faces the sun is lit and what faces away is shaded.
// (Above the water's edge the three readings are of loose sand's relief instead, bedAt: at the same place, for its
// scuffs; laid far larger, for the rolls of the whole beach; and finer, for its grains.)
#if defined( INTO_SEA_PICTURE )
const bool isSeaFloor = true;
#elif defined( ON_DRY_LAND )
const bool isSeaFloor = false;
#else
bool isSeaFloor = waterDepth > 0.0;
#endif
vec2 onSeaBed = laidTurned(onGround) / SEA_BED_SPAN;
vec4 seaBed = bedAt(onSeaBed, isSeaFloor, 0.0);
// (how much its height changes over a dot, by which whatever is cut out at a level of it is softened: rock standing
// out of sand had an edge of blocks, that crawled as the eye went by)
#ifdef CAN_MEASURE_ACROSS_A_PIXEL
float bedInADot = 0.7 * fwidth(seaBed.a);
#else
float bedInADot = 0.0;
#endif
vec4 seaBedSunward = bedAt(isSeaFloor
    ? onSeaBed + laidTurned(towardsSun) * (SLOPE_READ_OVER / SEA_BED_SPAN)
    : onGround / SAND_ROLLS_SPAN,
  isSeaFloor, isSeaFloor ? 0.0 : SAND_ROLLS_SOFTER);
// (And once much finer, for the rock's grain close to: a dot of the picture is a finger's breadth, and a swimmer's
// hand is nearer the floor than that can bear.)
vec4 bedFinely = bedAt(onSeaBed * GRAIN_FINER + 0.31, isSeaFloor, 0.0);
float rockGrain = bedFinely.r - SEA_BED_AVERAGES.r;
// (The grains of the sand itself, light and dark. On land it is the same reading again, and costs a hundredth of the frame:
// asked for only under the sea and near the eye, in a branch, it cost more.)
vec4 sandFinely = bedAt(onSeaBed * GRAIN_FINER + 0.31, false, 0.0);
float sandsGrain = sandFinely.b - 0.5;
// (The same finest reading is the grains of the sand at the feet, light and dark. Without it the sand a step away was
// the grit's own dots drawn large and soft: plaster.)
float grains = sandsGrain * GRAINS_SHOW * exp(-cameraDistance * 0.3);
float grit = (fineGrit + coarseGrit + grains) * (1.0 - 0.75 * smoothstep(0.0, 0.5, waterDepth));
// (From far off or high above, a picture's own marks show its repeat as a lattice over the whole reef: there
// it fades to its averages, and the floor's broad patterns alone are left.)
vec4 looseSandHere = seaBed;
vec4 looseSandRolls = seaBedSunward;
float floorBlurs = smoothstep(SEA_BED_SHOWS_WITHIN.x, SEA_BED_SHOWS_WITHIN.y, cameraDistance);
seaBed = mix(seaBed, SEA_BED_AVERAGES, floorBlurs);
seaBedSunward = mix(seaBedSunward, SEA_BED_AVERAGES, floorBlurs);
// (The ripples that small waves leave in the sand of a shallow floor are a picture too, of their slopes: the red
// and the blue of the grit's own picture, read at a scale of their own (sand-ripples.ts). Their ridges lie along
// the shore, since waves turn to run in on it wherever they come from: so the picture is laid round the atoll's
// centre, its ridges circles about it, which every shore here follows nearly enough (the ocean's, the lagoon's,
// and the islet's in the lagoon's middle). It goes a whole number of times round, to meet itself, and at each
// of three distances its own number of times, so that it is little stretched along its ridges; the three change
// over where the lagoon is too deep for ripples, and on land.
// (By the distance from the centre, which is exact. Laid by the distance from the shore, read from the shore's
// picture, ridges a hand's breadth apart took that picture's steps: it holds the shore to a few centimetres, a
// forearm at a time, and the ridges kinked at every step.)
// (The direction from the centre jumps a whole turn along the line due west of it, where the graphics card,
// which blurs a picture by how fast its coordinates change from dot to dot, would blur the ripples to nothing
// along a hairline. So the picture is read a second time by a direction that jumps due east instead, which
// finds the same dots of it, and each reading is used away from its own jump.)
float fromCentre = length(xz);
float roundTheIslet = lagoonSide * (1.0 - step(RIPPLES_ROUND_ISLET_WITHIN, fromCentre));
float ripplesGoRound = mix(mix(RIPPLES_GO_ROUND.x, RIPPLES_GO_ROUND.y, lagoonSide), RIPPLES_GO_ROUND.z, roundTheIslet);
float ripplesOut = fromCentre / SAND_RIPPLES_SPAN;
ripplesOut += dot(RIPPLES_WANDER_BY, sin(directionFromCentre * ripplesGoRound * RIPPLES_WANDER
  + vec2(1.5 * sin(ripplesOut * 0.8), ripplesOut * 1.9)));
// (On dry land this second reading is of the ripples the wind leaves in the sand, which march with the wind.)
vec2 windRipplesAt = vec2(dot(xz, vec2(-WIND_RIPPLES_MARCH.y, WIND_RIPPLES_MARCH.x)), dot(xz, WIND_RIPPLES_MARCH))
  / SAND_RIPPLES_SPAN;
vec2 ripplesReadWest = texture2D(map, isSeaFloor
  ? vec2((atan(-xz.y, -xz.x) / FULL_TURN + 0.5) * ripplesGoRound, ripplesOut)
  : windRipplesAt).rb;
#ifndef ON_DRY_LAND
vec2 sandRipples = mix(
  texture2D(map, vec2(directionFromCentre / FULL_TURN * ripplesGoRound, ripplesOut)).rb,
  ripplesReadWest,
  smoothstep(0.7, 0.9, abs(directionFromCentre) / HALF_TURN)) - 0.5;
#endif
#ifndef INTO_SEA_PICTURE
vec2 litterSunward = onGround + shadowOfACentimetre
  * min(isWrack ? WRACK_STANDS : LITTER_STANDS, LYING_SHADOWS_REACH / max(length(shadowOfACentimetre), 1e-4));
vec4 litterTileSunward = litterTileAt(
  vec2(litterSunward.x * 0.8 - litterSunward.y * 0.6, litterSunward.x * 0.6 + litterSunward.y * 0.8) / litterSpan,
  isWrack, SHADOWS_SOFTER);
#endif

// the net itself, read twice - the second time turned and finer - so that no repeat shows
#ifndef ON_DRY_LAND
vec4 lightNetRead = texture2D(uCaustics, lightNetUv + lightNetWobble);
vec4 turnedLightNetRead = texture2D(uCaustics, turnedNetUvAt(lightNetUv, lightNetWobble));
float lightNet = lightNetRead.a;
float turnedLightNet = turnedLightNetRead.a;
#endif

// How much more of the sun's light loose sand takes for the way it slopes, less 1.
float sunOnSlopes = 0.0;
if (waterDepth > PLAIN_FLOOR_DEPTH) {
  diffuseColor.rgb = PLAIN_FLOOR_SAND;
} else {
  // ---- Dry sand ----

  float broadPatches = groundFbm(xz * 0.11);
  // What the water's edge does to the sand - wet sand, the swash's lines, the lagoon's film and foam - reaches
  // from WETTED_FROM (lower where the lagoon's waves are up) to WETTED_TO and no further: outside that band every
  // part of it comes to exactly nothing, and none of it is worked out. (Most of the ground is outside it: the sea
  // floor and the land.)
#ifndef ON_DRY_LAND
  bool isByWatersEdge = height > WETTED_FROM - lagHi() && height < WETTED_TO;
#endif
  // The beach is in zones by height above the sea, each boundary wandering so that none is a contour line.
  // (The zones lie between the wetted band's foot and the top of the loose sand: nowhere else is the wander used.)
  float zoneWander = height > WETTED_FROM - lagHi() && height < LOOSE_SAND_TO ? groundNoise(xz * 0.23 + 7.0) - 0.5 : 0.0;
  // coral sand: near white, a touch warm; paler and greyer in broad patches. Most of the beach is clean.
  float broadShade = 0.94 + 0.12 * broadPatches;
  float fineShade = 0.97 + 0.06 * groundNoise(xz * 1.9);
  vec3 sand = mix(WARM_SAND, GREY_SAND, smoothstep(0.35, 0.7, broadPatches)) * broadShade * fineShade;

  // Loose dry sand is never flat: it is scuffed and dented, more in one stretch and less in the next, it rolls gently
  // from step to step, every grain and clod of it stands up, and where nobody has walked the wind leaves its ripples.
  // All of it is slopes (ground-tiles/sand-tile.ts), and how they rise towards the sun is how much less of the sun's
  // light they take (netOfLight, below: so that there is none of it in a shadow), and a little less of the sky's.
  // (It was soft ovals worked out one by one, shaded into the sand's colour: from standing height the beach was
  // plaster, and with the sun low, when a real one is all light and shade, it was the same plaster.)
  // (Every grain of it was a creature's: near the eye the picture's bits, read so much finer, are crumbs of coral and shell among
  // the grains, some whiter and some tan, grey or pink. How much of a dot is crumb goes straight by the reading, and which kind it
  // is by the grit round it: cut out sharply, and its kind told from the same reading, each was a spark as the eye crept.)
  float crumbKind = texelColor.g - uGritAverage;
  vec3 crumbColour = mix(PALE_CRUMB, mix(DARK_CRUMB, PINK_CRUMB, smoothstep(PINK_FROM.x, PINK_FROM.y, crumbKind)),
    smoothstep(DARK_FROM.x, DARK_FROM.y, crumbKind));
  sand *= mix(vec3(1.0), crumbColour, min(CRUMBS_COVER * sandFinely.a, 1.0));

  float loose = smoothstep(0.30, 0.62, height + zoneWander * 0.2)
    * mix(1.0, INLAND_RELIEF, smoothstep(1.75, LOOSE_SAND_TO, height));
  sand *= mix(1.0, LOOSE_SAND_PALENESS, loose);
#ifndef INTO_SEA_PICTURE
  if (loose > 0.0) {
    float trodden = smoothstep(0.35, 0.6, groundNoise(xz * 0.17 + 50.0));
    float scuffed = mix(SCUFFS.x, SCUFFS.y, trodden);
    // (how the sand rises to the world's east and south, from each picture as it is laid)
    float grainy = mix(SAND_GRAINS.x, SAND_GRAINS.y, smoothstep(SAND_GRAINS_BETWEEN.x, SAND_GRAINS_BETWEEN.y, groundInADot));
    vec2 slope = laidTurnedBack(scuffed * looseSandHere.rg + grainy * bedFinely.rg - 0.5 * (scuffed + grainy))
      + SAND_ROLLS * (looseSandRolls.rg - 0.5);
    slope = 2.0 * (SAND_STEEPEST * slope + WIND_RIPPLES * (1.0 - trodden)
      * smoothstep(WIND_RIPPLES_PATCHY.x, WIND_RIPPLES_PATCHY.y, broadPatches)
      * ((ripplesReadWest.x - 0.5) * vec2(-WIND_RIPPLES_MARCH.y, WIND_RIPPLES_MARCH.x)
        + (ripplesReadWest.y - 0.5) * WIND_RIPPLES_MARCH));
    // (the lamp in the sky: the moon's, once the sun is down)
    vec3 lamp = uSunDirection.y > 0.0 ? uSunDirection : uMoonDirection;
    // (The page's colours are as a screen shows them, where half the light is seven tenths of the number: hence the root.)
    sunOnSlopes = sqrt(max(1.0 - dot(slope, lamp.xz) / max(lamp.y, LOWEST_SUN_ON_SAND), 0.0)) - 1.0;
    // (With the sun low the lit sand all round throws its light into every hollow: less relief than the slopes alone would
    // give, and no pit with none of the sun's light in it. With none, sand at the feet at sundown was moon dust.)
    float lowSun = 1.0 - smoothstep(LOW_SUN.x, LOW_SUN.y, lamp.y);
    sunOnSlopes = loose * clamp(sunOnSlopes * (1.0 - LOW_SUN_SOFTENS * lowSun),
      mix(DARKEST_PIT, DARKEST_PIT_IN_LOW_SUN, lowSun),
      mix(1.0, BRIGHTEST_IN_LOW_SUN, lowSun));
    float hollow = 2.0 * scuffed * (looseSandHere.b - 0.5) + (looseSandRolls.b - 0.5);
    sand *= 1.0 + loose * (HOLLOW_SEES_LESS_SKY * min(hollow, 0.3) - SKY_FROM_SUNS_SIDE * dot(slope, towardsSun));
  }
#endif

  // ---- Wet sand towards the water ----

#ifndef ON_DRY_LAND
  if (isByWatersEdge) {
    // soaked: where the swash runs, the sand is dark, tan and packed flat. damp: above it a band that is still drying,
    // in patches. Both fade out just below the waterline (under water, the sea's own colour takes over).
    // (Wet sand is dark in the air; seen through water the same sand is bright again. Only the strip the small waves
    // actually reach, up to about 45 cm above the sea, is wet, and only a shade darker.)
    float aboveWaterline = smoothstep(-0.3, 0.0, height);
    float dampPatches = groundNoise(xz * 1.3) - 0.5;
    #ifdef SWASH_KEPT
    // (the ocean's beach is wetted by its swash: below)
    float soaked = 0.0;
    float damp = 0.0;
    #else
    float soaked = (1.0 - smoothstep(0.03, 0.30, height + zoneWander * 0.14)) * aboveWaterline;
    float damp = (1.0 - smoothstep(0.22, 0.60, height + zoneWander * 0.28 + dampPatches * 0.16)) * aboveWaterline;
    #endif

    // The lagoon's edge has no swash: only a film of water that laps a hand's breadth up the sand and slides back.
    // So there the wet sand is a narrow strip (and paler), and lapHeight is how high the film reaches at this moment.
    float slowLap = 0.028 * sin(uTime * 1.25 + 6.0 * groundNoise(xz * 0.13));
    float quickLap = 0.012 * sin(uTime * 2.7 + xz.x * 0.9 + xz.y * 0.7);
    float lapUnevenness = 0.02 * (groundNoise(xz * 0.9) - 0.5);
    float lapHeight = 0.035 + slowLap + quickLap + lapUnevenness;

    // From a medium wind up, small waves break on the lagoon's beaches (lagwave.glsl; water.frag.glsl draws them on
    // the water) - in a high wind bigger ones. Each runs up the sand as a sheet with a foaming edge, a hand or two
    // high, and slides back before the next: then lapHeight is that sheet's edge, and the sand is wet as high as the
    // biggest of them reach.
    float shoreWaves = lagoonSide > 0.01 ? lagExposure(xz) : 0.0;
    float sheetRunningUp = 0.0;   // the sheet is still running up (its edge foams)
    float waveFoam = 0.0;   // how much foam the wave that last came in has left
    float waveLight = 0.0;   // the light the waves throw on the sand under them
    if (shoreWaves > 0.003 && height > WETTED_FROM - lagHi() && height < 0.5) {
      vec3 wave = lagWave(xz, -height, uTime);
      float sinceCrest = wave.x;
      float waveSize = wave.y;
      float nextWaveSize = wave.z;
      float wavePhase = sinceCrest / LW_T;   // 0 as a crest comes in, 1 as the next one does
      float crestJustIn = waveSize * (1.0 - smoothstep(0.0, 0.12, wavePhase));

      // (in a high wind the waves stand up, and the sun through them falls on the sand as moving bands: bright under
      // a crest, where the water gathers the light like a lens, dim under its face)
      float nextCrest = smoothstep(0.93, 1.0, wavePhase) * 0.9;
      float nextFace = smoothstep(0.72, 0.9, wavePhase) * (1.0 - smoothstep(0.9, 0.95, wavePhase)) * 0.55;
      float bands = crestJustIn * 0.9 + nextWaveSize * (nextCrest - nextFace);
      float shallowEnough = 1.0 - smoothstep(0.5, 1.4, -height);
      float deepEnough = smoothstep(0.03, 0.2, -height);
      waveLight = lagHi() * lagEx(xz) * shallowEnough * deepEnough * bands;

      // (how far a wave runs up differs along the beach - higher here, lower a few steps on - and its edge is never
      // straight; in a high wind the big ones reach a foot up: a step and a half of sand)
      float strength = min(shoreWaves, 1.0);
      float alongBeach = 0.55 + 0.9 * groundNoise(xz * 0.7 + 3.0);
      float runUp = LAGOON_RUN_UP * (1.0 - exp(-0.2 * waveSize * alongBeach * shoreWaves / LAGOON_RUN_UP));
      float sheetTop = runUp * smoothstep(0.0, 0.3, wavePhase);   // as far as the sheet has got
      float sheetEdge = sheetTop * (1.0 - smoothstep(0.3, 0.95, wavePhase));
      float edgeWobble = 0.02 * (groundNoise(xz * 3.1) - 0.5);
      float edgeDrop = 0.03 * (nextWaveSize * smoothstep(0.7, 1.0, wavePhase) + crestJustIn);
      lapHeight = lapHeight * (1.0 - 0.6 * strength) + sheetEdge + strength * (edgeWobble - edgeDrop);

      // (the foam comes up the sand with the sheet's edge: none above where that has got to)
      float reach = 1.0 - smoothstep(-0.004, 0.006, height - 0.01 - sheetTop);
      float breakerSize = waveSize * shoreWaves;
      float bigEnough = smoothstep(0.06, 0.28, breakerSize);
      sheetRunningUp = bigEnough * smoothstep(0.0, 0.08, wavePhase) * (1.0 - smoothstep(0.25, 0.6, wavePhase));
      waveFoam = lagFoam(sinceCrest, breakerSize, lagSecondsInADot(-height, groundInADot)) * reach;
    }
    float lagoonSoakedHeight = height + zoneWander * 0.03;
    float lagoonSoaked = 1.0 - smoothstep(0.07 + 0.10 * shoreWaves, 0.14 + 0.13 * shoreWaves, lagoonSoakedHeight);
    soaked = mix(soaked, lagoonSoaked * aboveWaterline, lagoonSide);
    float lagoonDampHeight = height + zoneWander * 0.10 + dampPatches * 0.08;
    float lagoonDamp = 1.0 - smoothstep(0.10 + 0.12 * shoreWaves, 0.28 + 0.14 * shoreWaves, lagoonDampHeight);
    damp = mix(damp, lagoonDamp * aboveWaterline, lagoonSide);

    float dampShows = damp * (0.6 + 0.4 * smoothstep(0.3, 0.7, groundNoise(xz * 0.4 + 21.0)));
    vec3 dampTint = mix(vec3(1.0), vec3(0.955, 0.94, 0.91), dampShows);
    vec3 soakedColour = mix(vec3(0.92, 0.895, 0.85), vec3(0.945, 0.925, 0.89), lagoonSide);
    vec3 soakedTint = mix(vec3(1.0), soakedColour, soaked);
    sand *= dampTint * soakedTint;

    // soaked sand is glossy: at a low angle it mirrors the sky a little
    // (to an eye in the air. To one under water it is sand like any other: the beach met the surface in a dark blue band.)
    float grazing = (1.0 - clamp(normalize(toCamera).y, 0.0, 1.0)) * (1.0 - uUnderWater);
    vec3 skyInWetSand = skyInWater(uSkyHorizon, uNight);
    sand = mix(sand, skyInWetSand * 0.80, soaked * smoothstep(-0.02, 0.06, height) * grazing * grazing * grazing * 0.38);

    #ifdef SWASH_KEPT
    if (lagoonSide < 0.99) {
      // (Below the still sea that reading is of the floor's own picture: the grains have gone by there, or it drew a line.)
      float grainsOfWetSand = isSeaFloor ? 0.0 : (bedFinely.b - 0.5) * smoothstep(0.0, 0.05, height);
      vec3 withSwash = sandWithSwash(sand, grainsOfWetSand, xz, height, shoreRound.a, roundTheShore, metresOffshore,
        xz / max(length(xz), 1e-3), normalize(toCamera), towardsSun, uDaylight);
      float drawnBySwash = (1.0 - lagoonSide) * smoothstep(WETTED_FROM, WETTED_FROM + 0.2, height);
      sand = mix(sand, withSwash, drawnBySwash);
      // (what the swash has wetted it has washed flat)
      totalEmissiveRadiance += SKY_IN_WET_SAND * skyInWetSand * skyInSwash * drawnBySwash;
      wettedBySwash *= drawnBySwash;
      sunOnSlopes *= 1.0 - wettedBySwash;
    }
    #endif

    if (lagoonSide > 0.01) {
      // Under the film the sand shows clear but a touch cooler, and glassier; at the film's leading edge a thin broken
      // thread of white (broken along the shore and in time, so that it never reads as a drawn line).
      // (the film is painted from the lapping edge down to where the water proper starts to show, 20-30 cm under the
      // still level: without that the first metre of water looks like dry sand)
      float belowLap = 1.0 - smoothstep(lapHeight - 0.004, lapHeight + 0.004, height);
      float film = belowLap * smoothstep(-0.32, -0.2, height) * lagoonSide;
      sand = mix(sand, sand * vec3(0.90, 0.94, 0.95), film * 0.8);
      sand = mix(sand, skyInWetSand * 0.85, film * grazing * grazing * 0.36);
      float lace = max(lightNet, turnedLightNet);
      float rimWidth = mix(0.009, 0.02, sheetRunningUp);
      float onRim = exp(-pow((height - lapHeight) / rimWidth, 2.0));
      float brokenThread = smoothstep(0.42, 0.66, groundNoise(vec2(xz.x + xz.y, xz.x - xz.y) * 1.7 + uTime * 0.15));
      float foamingEdge = 0.45 + 0.55 * smoothstep(0.2, 0.6, lace);
      float rim = onRim * mix(brokenThread, foamingEdge, sheetRunningUp) * lagoonSide;
      sand = mix(sand, vec3(0.96, 0.97, 0.97), rim * mix(0.26, 0.9, sheetRunningUp) * (0.35 + 0.65 * uDaylight));
      // (the foam of a broken wave: on the sheet running up the sand, and in the last hand's depth of water, which is
      // drawn here and not by water.frag.glsl: only this shader knows just where the ground meets the water. White
      // where fresh, then lace.)
      if (waveFoam > 0.01) {
        float lacePattern = lace * 0.7 + 0.3 * groundNoise(xz * 2.3 + uTime * 0.2);
        float foamDepth = 1.0 - smoothstep(0.10, 0.2, -height);
        float foam = smoothstep(0.9 - waveFoam, 1.1 - waveFoam, lacePattern) * film * foamDepth;
        sand = mix(sand, vec3(0.90, 0.95, 0.95), film * waveFoam * 0.3);   // (the sheet itself is milky with bubbles)
        sand = mix(sand, vec3(0.97, 0.98, 0.98), foam * 0.9 * (0.35 + 0.65 * uDaylight));
      }
    }
    sand *= 1.0 + 0.3 * waveLight * uDaylight;   // (the light the lagoon's shore waves throw on the sand under them)
  }
#endif

#ifndef INTO_SEA_PICTURE
  // ---- Shells, coral chips and pebbles, and the wrack ----

  float wrack = 0.0;

  // Bits of coral and shell lie over the whole of the dry beach, thickest on the line where the last high tide left its
  // drift: coarse coral sand is never clean of them. They are the sand's own picture's, which has their relief.
  // (The lagoon's tide line is low and thin.)
  if (height > 0.2 && !isSeaFloor) {
    float driftLine = mix(0.85, 0.34, lagoonSide);
    float driftsNoise = groundNoise(xz * 0.21);
    float driftWander = 0.25 * driftsNoise * (1.0 - 0.6 * lagoonSide);
    float driftWidth = mix(0.13, 0.07, lagoonSide);
    float onDrift = exp(-pow((height - driftLine - driftWander) / driftWidth, 2.0));
    float twoStepsNoise = groundNoise(xz * 0.45 + 17.0);
    float bits = (BEACH_BITS.x + BEACH_BITS.y * onDrift) * (0.3 + 1.4 * twoStepsNoise)
      * smoothstep(0.2, 0.45, height);
    // (never quite all of them: at that threshold the bare sand between them would be a bit too)
    bits = min(bits, 0.9);
    float bitCover = smoothstep(1.0 - bits, 1.03 - bits, looseSandHere.a);
    // (bleached for the most part, and now and then one grey, or tan, or with a little pink left)
    // (by the broad patterns, in bands a hand or two across: told from the reading that cuts it out, a bit was peppered with
    // all three kinds along its edge, and twinkled as the eye crept)
    float bitsKind = fract(BITS_KINDS * (twoStepsNoise + driftsNoise));
    vec3 bitColour = mix(BLEACHED_BIT, mix(GREY_BIT, PINK_BIT, step(0.8, bitsKind)), step(0.62, bitsKind));
    sand = mix(sand, bitColour, bitCover);
    // And along the same line the sea leaves its wrack: dead sea grass, weed and splinters of wood in a mass of crumbs,
    // in stretches, never a drawn line (its own picture: ground-tiles/wrack-tile.ts).
    // (Heaped here and nearly gone there, over a few steps and over many; by patterns read already: each reading more was a
    // hundredth of the frame. Of one width it was a rope laid along the beach. The
    // lagoon's small waves leave a loose scatter and no heaps: as a line, it was a row of dashes a hand wide.)
    float wrackHeaped = smoothstep(WRACK_HEAPED.x, WRACK_HEAPED.y,
      0.62 * groundNoise(xz * 0.17 + 31.0) + 0.38 * twoStepsNoise);
    float wrackClump = 0.6 * groundNoise(xz * 1.7 + 12.0) + 0.4 * clamp(0.5 + WRACK_CLUMPS_BY_GRIT * broadGrit, 0.0, 1.0);
    float wrackLine = pow(onDrift, mix(WRACK_WIDTHS.x, WRACK_WIDTHS.y, max(wrackHeaped, lagoonSide)))
      * mix(WRACK_LEAST, 1.0, wrackHeaped) * mix(1.0, WRACK_ON_LAGOON, lagoonSide);
    // (and higher up, in places, what is left of an older and higher tide's, thinner and bleached; with loose bits between)
    float aboveDrift = (height - driftLine - driftWander) / driftWidth;
    float olderLine = exp(-pow((aboveDrift - OLDER_WRACK_ABOVE - OLDER_WRACK_WANDERS * (broadPatches - driftsNoise)) * OLDER_WRACK_NARROWER, 2.0))
      * smoothstep(OLDER_WRACK_WHERE.x, OLDER_WRACK_WHERE.y, 1.0 - twoStepsNoise + 0.5 * (broadPatches - 0.5));
    float strays = WRACK_STRAYS * smoothstep(-1.5, 0.0, aboveDrift) * smoothstep(OLDER_WRACK_ABOVE + 1.5, OLDER_WRACK_ABOVE, aboveDrift);
    float isOlder = clamp(olderLine - wrackLine, 0.0, 1.0);
    float wrackHeaps = max(wrackLine, OLDER_WRACK * olderLine) * (0.2 + 1.3 * wrackClump);
    wrack = max(WRACK * smoothstep(WRACK_HEAPS.x, WRACK_HEAPS.y, wrackHeaps), strays * wrackClump)
      * (1.0 - smoothstep(0.6 * WRACK_WITHIN, WRACK_WITHIN, cameraDistance)) * (isWrack ? 1.0 : 0.0);
    vec2 wrackFrom = thingsShowFrom(wrack);
    float wrackCover = coverOfThings(litterTile, litterInADot, wrackFrom, wrack,
      coverInClumps(wrack, WRACK_FULL_COVER * wrack, rankOfClump(wrackClump, 1.7)), thingsBlur);
    // (a heap has a light side and a dark one, and the sand beside it lies in its shadow)
    float wrackRelief = mix(wrackCover - inShadowOfThings(litterTileSunward, wrackFrom, wrack), WRACK_RELIEF * (litterTile.a - litterTileSunward.a),
      wrackCover * smoothstep(0.3, 0.7, wrack));
    sand = mix(sand, litterTile.rgb * mix(vec3(1.0), OLDER_WRACK_BLEACHED, isOlder), wrackCover) * litAgainstSun(wrackRelief, WRACK_SHADOWS * (1.0 - thingsBlur) * sunOnRelief);
    sunOnSlopes *= 1.0 - wrackCover;
  }
#endif
  diffuseColor.rgb = sand;

  if (height > -0.1) {
    // ---- Dry land, and the beach above the waterline ----

    vec4 treeCover = texture2D(uTreeCover, xz / TREE_COVER_SPAN + 0.5);
#ifdef INTO_SEA_PICTURE
    sand *= mix(vec3(1.0), UNDER_A_SHRUB, treeCover.a);
    diffuseColor.rgb = sand;
#else
    // The ground of an atoll's islet is coral sand and gravel from shore to shore: there is no lawn, and of soil
    // only patches where the trees' litter has rotted longest. What changes, going in from the beach, is what
    // lies on it: stones thrown up by storms, the litter of the trees, and the low plants that creep over it. Each is a picture of the real thing (ground-tiles.ts),
    // laid as thickly as this spot calls for: by how far inland it is, by the turf's broad patterns (read from
    // their picture: where it is lush, where dried out, the edges' wander), and by what stands over it (the map
    // of the trees: litter under a crown, creepers at a shrub's foot).
    vec4 turfPatterns = texture2D(uTurfPatterns, xz / TURF_PICTURE_SPAN + 0.5);
    float edgeWander = (turfPatterns.a * 2.0 - 1.0) * TURF_WANDER_KEPT;
    float layerHeight = height + edgeWander + (groundFbm(xz * 1.7) - 0.5) * 0.5;
    float plantsEdge = layerHeight + (groundFbm(xz * 0.9 + 3.0) - 0.5) * 1.3 + (groundNoise(xz * 3.3) - 0.5) * 0.30;
    // (0 on the open beach, 1 inland: it comes in over a broad, ragged band, in islands and tongues)
    float inland = smoothstep(INLAND_BETWEEN.x, INLAND_BETWEEN.y, plantsEdge);
    float backOfBeach = smoothstep(1.15, 1.65, layerHeight);
    // (What lies or stands on the open beach, a boulder or a log, shades the sand at its foot whatever the sun does.)
    sand *= mix(vec3(1.0), UNDER_A_SHRUB, treeCover.a * (1.0 - smoothstep(0.0, 0.3, backOfBeach)));
    diffuseColor.rgb = sand;
    // (and so has little of the relief the sun gives sand in the open: the map darkens the ground where no shadow falls)
    sunOnSlopes *= mix(1.0, RELIEF_IN_SHADE, treeCover.a);

    if (backOfBeach > 0.0) {
      float lushness = turfPatterns.r;
      float dryness = turfPatterns.g;
      float broadWaves = turfPatterns.b * 2.0 - 1.0;
      float underCrown = treeCover.r;
      float atShrubsFoot = treeCover.g;
      float deepShade = treeCover.b;
      float patchy = groundFbm(xz * 0.33 + 40.0) - 0.5;

      float handsBreadthNoise = groundNoise(xz * 7.3 + 3.0);
      float fingersBreadthNoise = groundNoise(xz * 23.0);
      float halfStepNoise = groundNoise(xz * 1.9 + 21.0);
      float crumb = 0.5 * halfStepNoise + 0.32 * handsBreadthNoise + 0.18 * fingersBreadthNoise;
      float clump = rankOfClump(crumb, 1.9);

      // (A path's edge wanders by a step and more, and crumbles: litter and creepers come in over it by tongues. With an edge
      // a hand wide and a foot's wander it was a paved ribbon, and with an even one, from the air, a blurred white one.)
      float fromPath = footpathDistance(xz) + (groundNoise(xz * 0.23 + 3.0) - 0.5) * 1.3
        + (groundNoise(xz * 0.9) - 0.5) * 0.8 + (crumb - 0.5) * PATHS_EDGE_CRUMBLES;
      // (and it is worn bare in one stretch and grown over in the next)
      float worn = mix(LEAST_WORN, 1.0, smoothstep(0.3, 0.6, groundNoise(xz * 0.31 + 77.0))) * inland;
      float onPath = smoothstep(PATH_WIDE.y, PATH_WIDE.x, fromPath) * worn;
      float offPath = 1.0 - smoothstep(PATH_CLEARS.y, PATH_CLEARS.x, fromPath) * worn;

      // The sand itself, inland: a shade greyer for the dust of old leaves, and darker where the shade is deep
      // and what falls rots where it lies.
      vec3 ground = sand * mix(vec3(1.0), GROVE_SAND, max(inland, 0.6 * backOfBeach));
      ground *= mix(vec3(1.0), DEEP_SHADE_STAIN, deepShade * inland);
      ground *= mix(vec3(1.0), SAND_AMONG_LITTER, smoothstep(CROWNS_CLOSE.x, CROWNS_CLOSE.y, deepShade + 0.5 * patchy) * inland * offPath);

      // Soil, in small patches where the litter has rotted longest. Its edge is a crumb's: dark over pale in
      // specks and tongues, by the ground's fine noise, never a line.
      // (and by the ground's own wander over a step or two: without it a tree's patch of soil was a disc)
      float soilIsMade = dot(SOIL_GATHERS, vec3(underCrown, deepShade, lushness));
      float soilGathers = soilIsMade
        + 2.0 * (groundFbm(xz * 0.23 + 57.0) - 0.5) + 0.5 * patchy + 0.6 * (groundNoise(xz * 0.8 + 11.0) - 0.5);
      float soil = smoothstep(SOIL_BETWEEN.x, SOIL_BETWEEN.y, soilGathers) * inland * offPath
        * smoothstep(SOIL_NEEDS.x, SOIL_NEEDS.y, soilIsMade);
      float soilCover = smoothstep(1.0 - soil, 1.12 - soil, crumb) * step(0.004, soil);
      ground = mix(ground, SOIL * (0.82 + 0.36 * groundNoise(xz * 5.1 + 8.0)), soilCover);

      // 1. Stones. A band of rubble at the back of the beach, where storms leave it; inland, banks of gravel
      // with sand between. A path is trodden sand, with none.
      float rubbleBand = smoothstep(0.95, 1.3, layerHeight) * smoothstep(RUBBLE_BAND.x, RUBBLE_BAND.y, groundFbm(xz * 0.5 + 13.0))
        * (1.0 - inland);
      float gravelBanks = smoothstep(GRAVEL_BANKS.x, GRAVEL_BANKS.y, broadWaves + patchy * 1.2);
      float stones = max(rubbleBand * STONES.y, inland * STONES.x * gravelBanks);
      stones *= (1.0 - onPath) * (1.0 - wrack);
      float atBanksEdge = smoothstep(0.0, 0.2, stones) * (1.0 - smoothstep(0.7, 1.0, stones));
      stones = clamp(stones + STONES_GATHER * (crumb - 0.5) * atBanksEdge, 0.0, 1.0);
      vec2 stonesFrom = stonesShowFrom(stones);
      float stoneCover = coverOfThings(gravelTile, gravelInADot, stonesFrom, stones, coverInClumps(stones, GRAVEL_FULL_COVER, clump), thingsBlur);
      float stonesTowardsSun = inShadowOfThings(gravelTileSunward, stonesFrom, stones);
      // (thickest, it is the whole bed as painted, grit and all; and there a stone's rank stands for its height)
      // (its edge is broken by the crumb of the ground: cut off by the amount alone, a bank ended as a stain does)
      float wholeBed = smoothstep(0.82, 0.98, stones + 0.8 * (crumb - 0.5));
      float stoneRelief = mix(stoneCover - stonesTowardsSun, BED_RELIEF * (gravelTile.a - gravelTileSunward.a),
        wholeBed);
      stoneCover = max(stoneCover, wholeBed);
      float inABank = smoothstep(0.45, 0.9, stones);
      vec3 loneStoneTint = LONE_STONE_TINT * mix(vec3(1.0), GROVE_SAND, max(inland, 0.6 * backOfBeach));
      vec3 stoneTint = mix(loneStoneTint, GRAVEL_TINT, inABank) * mix(vec3(1.0), STONE_IN_SOIL, soilCover);
      float trodden = 0.6 * groundNoise(xz * 0.62 + 17.0) + 0.25 * handsBreadthNoise + 0.15 * fingersBreadthNoise - 0.5;
      ground *= mix(vec3(1.0), PATH_SAND * (1.0 + PATH_TRODDEN_UNEVENLY * trodden), onPath);
      float sunOnThings = (1.0 - thingsBlur) * sunOnRelief;
      // (A stone's picture is light on top and darker down its sides: where it darkens towards the sun is its sunlit side, and
      // where it lightens, its far one. And near the eye it is pocked as dead coral is, by the sand's finest picture.)
      float roundness = clamp(STONES_ROUND * (gravelTile.g - gravelTileSunward.g), -STONES_FAR_SIDE, STONES_SUNLIT_SIDE) * sunOnThings;
      float pores = STONES_PORES * clamp(sandsGrain, -0.08, 0.04)
        * (1.0 - smoothstep(SAND_GRAINS_BETWEEN.x, SAND_GRAINS_BETWEEN.y, groundInADot));
      ground = mix(ground, gravelTile.rgb * stoneTint * (1.0 + roundness + pores), stoneCover);
      sunOnSlopes *= 1.0 - stoneCover;
      ground *= litAgainstSun(stoneRelief, sunOnThings * mix(LONE_STONES_SHADOW, 1.0, inABank));

      // 2. Litter. A thin drift along the back of the beach; inland a little everywhere, and thick under the
      // crowns it falls from. Little on a path: feet clear it.
      // (It gathers in drifts a step or two across, with barer ground between, and a drift's edge is ragged.)
      float drift = smoothstep(0.32, 0.68, 0.6 * groundNoise(xz * 0.7 + 5.0) + 0.4 * halfStepNoise);
      float litter = backOfBeach * LITTER.x + inland * LITTER.y + underCrown * LITTER.z + patchy * 0.5
        + LITTER_ON_SOIL * soilCover + LITTER_DRIFTS * (drift - 0.5);
      litter = clamp(litter, 0.0, 1.0) * max(offPath, LITTER_ON_PATH) * backOfBeach * (isWrack ? LITTER_AMONG_WRACK : 1.0);
      float inTheOpen = (1.0 - inland) * (1.0 - smoothstep(0.1, 0.5, underCrown));
      litter *= mix(1.0, smoothstep(LITTER_GATHERS.x, LITTER_GATHERS.y, litter), inTheOpen);
      vec2 litterFrom = thingsShowFrom(litter);
      float litterCover = coverOfThings(litterTile, litterInADot, litterFrom, litter, coverInClumps(litter, LITTER_FULL_COVER, clump), thingsBlur);
      float litterTowardsSun = inShadowOfThings(litterTileSunward, litterFrom, litter);
      // (it bleaches to straw and grey where the ground is dried out, and is darker in deep shade)
      vec3 litterColour = litterTile.rgb * LITTER_TINT * mix(vec3(1.0), BLEACHED_LITTER, dryness * dryness)
        * mix(vec3(1.0), DEEP_SHADE_STAIN, deepShade);
      litterColour = mix(litterColour, SAND_AMONG_LITTER, LITTER_PALES_IN_THE_OPEN * inTheOpen);
      // (A leaf that lies flat throws no shadow: one does where its edge has curled up off the sand, which is
      // here and there along it. With a shadow all along every edge, each leaf lay over "a grey copy of itself",
      // as a sticker does.)
      float curledUp = smoothstep(LITTER_CURLS.x, LITTER_CURLS.y, 0.65 * handsBreadthNoise + 0.35 * fingersBreadthNoise);
      sunOnSlopes *= 1.0 - litterCover;
      ground = mix(ground, litterColour, litterCover)
        * litAgainstSun((litterCover - litterTowardsSun) * curledUp, sunOnThings);

      // 3. Low plants. Runners reach out over the sand from where the plants begin; inland they make mats where
      // the ground is lush and round the feet of shrubs, and leave the dry stretches and the deep shade bare.
      float tongues = smoothstep(0.3, 0.62, groundNoise(xz * 0.31 + 31.0));
      float runnersOut = smoothstep(1.25, 1.75, plantsEdge) * (1.0 - inland) * (0.1 + 0.8 * lushness) * tongues;
      float mats = LOW_PLANTS.x + LOW_PLANTS.y * lushness + LOW_PLANTS.z * atShrubsFoot - 0.35 * dryness
        - 0.4 * deepShade + LOW_PLANTS_UNDER_A_SHRUB * treeCover.a + patchy * 0.9;
      mats = smoothstep(LOW_PLANTS_IN_MATS.x, LOW_PLANTS_IN_MATS.y, mats);
      float lowPlants = clamp(max(runnersOut, inland * mats * THICKEST_MAT), 0.0, 1.0) * offPath;
      vec2 lowPlantsFrom = thingsShowFrom(lowPlants);
      float plantCover = coverOfThings(lowPlantsTile, lowPlantsInADot, lowPlantsFrom, lowPlants,
        coverInClumps(lowPlants, LOW_PLANTS_FULL_COVER, clump), thingsBlur);
      ground = mix(ground, lowPlantsTile.rgb, plantCover);
      sunOnSlopes *= 1.0 - plantCover;

      // (bare rock on the highest ground, of which the atoll has little)
      if (height > 9.5) {
        float rock = smoothstep(10.6, 12.6, height + (groundNoise(xz * 0.5) - 0.5) * 2.0);
        ground = mix(ground, ROCK_GREY * (0.7 + 0.6 * groundFbm(xz * 1.5)), rock);
      }
      // Under a shrub's low roof the ground is dark whatever the sky: little of the sky is seen from there. (The
      // lamp's shadow is the sun's alone, and under cloud a bush stood on ground as light as the open sand.)
      ground *= mix(vec3(1.0), UNDER_A_SHRUB, treeCover.a * smoothstep(0.0, 0.3, backOfBeach));
      diffuseColor.rgb = ground;
    }
#endif
  }
}

// ---- Cloud shadows and grit ----

// The sun lamp is already dimmed by however much cloud stands between the sun and the camera (lights.ts); this adds
// the difference between here and there, so that a shadow's edge can be seen crossing the ground.
float sunThroughCloudHere = texture2D(uCloudShadeMap, xz / CLOUD_SHADE_SPAN_M + 0.5).r;
float lightHere = mix(CLOUD_SHADOW_LIGHT, 1.0, sunThroughCloudHere);
float lightAtCamera = mix(CLOUD_SHADOW_LIGHT, 1.0, texture2D(uCloudShadeMap, uCameraPosition.xz / CLOUD_SHADE_SPAN_M + 0.5).r);
diffuseColor.rgb *= lightHere / lightAtCamera;
diffuseColor.rgb *= 1.0 + (grit - GRAINS_WASHED_FLAT * wettedBySwash * grains) * 0.55;

netOfLight = sunOnSlopes;
#ifndef ON_DRY_LAND
if (waterDepth > 0.0) {
  // ---- The sea floor ----

  // A reef's floor is sand, rubble and rock, and which lies where is what makes a lagoon look like one from above:
  // pale sand, dark patches of reef. In the lagoon the rock stands in patches; on the ocean's reef it covers the
  // high ground - the gardens' mounds, the crest, the fore reef's spurs - and sand lies in the pools, the grooves
  // and the channel. Each is worked out here as an amount (how hard the floor is, how near to reef, how thickly
  // rubble lies, how lived in the sand is), from the floor's shape, the reef's pictures and the ground's broad
  // patterns; then pictures of the real things are laid by those amounts, as they are on land.
  float onTheReef = step(0.0, metresOffshore);
  float coralPattern = groundFbm(xz * 0.17 + 31.0) + 0.30 * (groundFbm(xz * 0.95 + 7.0) - 0.5);
  // (One stretch of floor differs from the next, over tens of metres. This and the other broad patterns below
  // are single readings of the noise: the pictures laid by them bring ragged edges of their own.)
  float stretch = groundNoise(xz * 0.047 + 91.0);

  // (The reef's cover here, from its picture: how much is high ground, how much bare pavement, how much of a
  // ridge the crest is; and how nearly level the ground is, by the island's own formula.)
  vec4 reefCover = texture2D(uReefCover, xz / REEF_COVER_SPAN + 0.5);
  // (And as it is a few steps away, now this way and now that: where either is rock there is rock, so that a reef runs
  // out over the sand in tongues and crumbles into single knobs. By the ground's own shape alone each mound of the
  // gardens was a smooth oval cut out of paper.)
  vec2 reefStrays = REEF_STRAYS.x * (vec2(groundNoise(xz * 0.31 + 61.0), groundNoise(xz.yx * 0.31 + 83.0)) - 0.5)
    + REEF_STRAYS.y * (vec2(groundNoise(xz * 1.3 + 19.0), groundNoise(xz.yx * 1.3 + 47.0)) - 0.5);
  vec4 reefAstray = texture2D(uReefCover, (xz + reefStrays) / REEF_COVER_SPAN + 0.5);
  reefCover.r = max(reefCover.r, reefAstray.r);
  reefCover.a = min(reefCover.a, reefAstray.a);
  float hard = 0.0;         // 0 where the floor is sand, to 1 where it is all rock
  float nearReef = 0.0;     // 0 far from rock, to 1 at its edge and on it: rubble gathers there, and nothing burrows
  float crusted = 0.0;      // how much of the rock is the pounded crest's: paler, and pink with crust
  float rubbleBanks = 0.0;  // the banks of rubble that storms leave behind the crest
  float onForeReef = 0.0;   // 0 inside the ocean reef's crest, to 1 on its seaward slope
  // (The ocean's reef however shallow it lies: where its flat rose to within a foot of the surface, whole triangles
  // of it were plain sand with straight edges.)
  if (waterDepth > 0.3 || metresOffshore > REEF_BEGINS) {
    float inLagoonDepths = smoothstep(0.6, 1.7, waterDepth) * (1.0 - smoothstep(5.5, 7.9, waterDepth));
    float lagoonReef = smoothstep(REEF_EDGE.x, REEF_EDGE.y, coralPattern) * inLagoonDepths;
    float nearLagoonReef = smoothstep(REEF_EDGE.x - REEFS_SKIRT, REEF_EDGE.x + 0.04, coralPattern) * inLagoonDepths;
    // (and rock covers the tops of the lagoon's patch reefs, which stand up out of its basin: shallow ground well
    // out from the shore, its edge broken up by the pattern)
    float outInLagoon = -(metresOffshore + landWidth);
    float patchReefDepth = waterDepth + 1.2 * (coralPattern - 0.5);
    float farOut = smoothstep(26.0, 40.0, outInLagoon);
    // (Not in the shallows of the islet that stands there: its beach runs down into sand, and the reef begins
    // further out, sooner here and later there and in stretches not at all, so that it is no dark ring round
    // the islet at one depth.)
    float beginsDeeper = min(ISLETS_REEF_WANDERS * (groundNoise(xz * 0.13 + 71.0) - 0.5), 0.3);
    float clearOfBeach = smoothstep(CLEAR_OF_ISLETS_BEACH.x, CLEAR_OF_ISLETS_BEACH.y, waterDepth + beginsDeeper)
      * farOut;
    lagoonReef = max(lagoonReef, (1.0 - smoothstep(1.5, 2.9, patchReefDepth)) * clearOfBeach);
    nearLagoonReef = max(nearLagoonReef, (1.0 - smoothstep(2.4, 4.2, patchReefDepth)) * clearOfBeach);
    // (What follows down to the crest's rock is the ocean reef's alone: in the lagoon it all comes to nothing, and
    // is not worked out.)
    float oceanReef = 0.0;
    float nearOceanReef = 0.0;
    if (onTheReef > 0.5) {
      float beyondBeachShallows = max(metresOffshore - REEF_BEGINS, 0.0);
      float alongTheReef = clamp(metresOffshore, 0.0, REEF_BEGINS) + beyondBeachShallows / shoreRound.g;
      // (the pattern breaks up the edges of the high ground, so that no patch has the outline of its mound)
      float ragged = 0.55 * (coralPattern - 0.5) + 0.3 * (groundNoise(xz * 1.3 + 4.0) - 0.5);
      float highGround = reefCover.r + ragged;
      float onHighGround = smoothstep(0.34, 0.66, highGround);
      float scatteredHeads = 0.7 * smoothstep(0.66, 0.78, coralPattern) * smoothstep(REEF_BEGINS, GARDENS_BEGIN, alongTheReef);
      // (none in the last of the shallows, where the swash runs, and it thins out down the drop-off)
      float inReefDepths = smoothstep(0.3, 0.9, waterDepth) * (1.0 - smoothstep(14.0, 22.0, waterDepth));
      oceanReef = max(onHighGround, scatteredHeads) * inReefDepths;
      nearOceanReef = smoothstep(0.34 - REEFS_SKIRT, 0.4, highGround) * inReefDepths;
      // The crest is pounded by the white water: less grows there than pale rock, crusted pink in places. Where
      // it is a ridge, the pink alga that built it covers most of it; and the flat behind a high ridge is the
      // same rock, bare. (Both show however shallow they lie, where coral would not.)
      float onCrest = smoothstep(CREST_BEGINS - 8.0, CREST_BEGINS + 4.0, alongTheReef)
        * (1.0 - smoothstep(FORE_REEF_BEGINS - 2.0, FORE_REEF_BEGINS + 14.0, alongTheReef));
      float ridgeHere = reefCover.b;
      float bareFlat = reefCover.g * smoothstep(-0.3, 0.05, ragged);
      oceanReef = max(oceanReef, max(onCrest * ridgeHere * onHighGround, bareFlat));
      crusted = max((0.65 + 0.3 * ridgeHere) * onCrest, 0.85 * bareFlat);
      // (The shallows inside the gardens are pavement under a veneer of sand, and in stretches the veneer is
      // worn through: knobs of rock stand out of the sand there, with rubble round them.)
      float wornThrough = groundNoise(xz * 0.071 + 53.0) + 0.5 * (coralPattern - 0.5);
      float inTheShallows = smoothstep(REEF_BEGINS, REEF_BEGINS + 14.0, alongTheReef)
        * (1.0 - smoothstep(GARDENS_BEGIN - 6.0, GARDENS_BEGIN + 10.0, alongTheReef)) * inReefDepths;
      oceanReef = max(oceanReef, PAVEMENT_SHOWS * inTheShallows * smoothstep(0.52, 0.74, wornThrough));
      nearOceanReef = max(nearOceanReef, inTheShallows * smoothstep(0.46, 0.58, wornThrough));
      onForeReef = smoothstep(FORE_REEF_BEGINS - 6.0, FORE_REEF_BEGINS + 14.0, alongTheReef);
      // (and behind the crest storms leave banks of what they break off it)
      rubbleBanks = smoothstep(GARDENS_BEGIN, CREST_BEGINS - 6.0, alongTheReef) * (1.0 - onCrest)
        * smoothstep(0.5, 0.68, groundNoise(xz * 0.11 + 23.0));
    }
    hard = mix(lagoonReef, oceanReef, onTheReef);
    nearReef = mix(nearLagoonReef, nearOceanReef, onTheReef);
  }

  // Round the coral heads (reef-map.ts: its map's green channel) the floor is not sand but old reef, solid at a
  // head's foot and breaking up into the sand further out. (none beyond the edge of the map)
  vec2 reefUv = xz / REEF_MAP_SPAN + 0.5;
  vec4 reefHere = texture2D(uReefMap, reefUv) * step(abs(reefUv.x - 0.5), 0.49) * step(abs(reefUv.y - 0.5), 0.49);
  // (its edge is as crumbled as the reef's: astray, but for the head's own foot, which stands in it)
  float apron = max(texture2D(uReefMap, reefUv + reefStrays / REEF_MAP_SPAN).g, smoothstep(0.7, 1.0, reefHere.g));
  if (apron > 0.01) {
    float apronEdge = apron + (groundFbm(xz * 0.9 + 5.0) - 0.5) * 0.8;
    // (None in the shallows by a beach, where the swash keeps the sand moving: a head that stands near the shore
    // had its old reef drawn right up to the waterline, where it stopped in a straight line. It comes in with the
    // depth, sooner here and later there, so that its edge is no line of equal depth either.)
    float deepEnough = smoothstep(OLD_REEF_BELOW.x, OLD_REEF_BELOW.y, waterDepth + (apronEdge - 0.5) * 0.6);
    hard = max(hard, smoothstep(0.30, 0.66, apronEdge) * deepEnough);
    nearReef = max(nearReef, smoothstep(0.30 - REEFS_SKIRT, 0.36, apronEdge) * deepEnough);
  }
  // Sand does not lie on a steep slope: the walls of the reef's grooves and pools, the flanks of a patch reef and
  // the face of the drop-off are bare reef, at any depth, with the sand on the ledges and at the foot. Loose sand
  // rests at some 30 degrees; and the fore reef's long slope is reef rock wherever it is not nearly level, as a
  // real one is, with sand only on its terraces and in its grooves. (The pattern moves the limit a little, so
  // that it is no contour of the slope.)
  vec2 sandLiesTo = mix(SAND_LIES_ON_SLOPES, SAND_LIES_ON_FORE_REEF, onForeReef);
  float tooSteepForSand = 1.0 - smoothstep(sandLiesTo.x, sandLiesTo.y, reefCover.a + 0.08 * (coralPattern - 0.5));
  hard = max(hard, tooSteepForSand * smoothstep(0.3, 0.9, waterDepth));
  // Where coral grows there is rock for it to grow on: it runs out over the edges of the high ground (the map's blue
  // channel says how much of the floor it covers, coral-cover.ts), so that a sand groove's edge is no straight line.
  // (And on the outer slope the grooves' sand is choked in places by what has slid down into it, blocks and rubble with
  // coral on them: between those stretches it lies open, wider and narrower.)
  float coralEdge = (reefHere.b + 0.35 * (coralPattern - 0.5))
    * max(1.0 - onTheReef, smoothstep(0.02, 0.3, reefCover.r));
  float choked = groundNoise(xz * 0.115 + 37.0) + 0.55 * (groundNoise(xz * 0.41 + 8.0) - 0.5);
  float coralsRock = max(smoothstep(CORALS_ROCK.x, CORALS_ROCK.y, coralEdge),
    onForeReef * smoothstep(GROOVES_CHOKED.x, GROOVES_CHOKED.y, choked + 0.3 * reefCover.r));
  hard = max(hard, CORALS_ROCK.z * coralsRock);
  nearReef = max(nearReef, coralsRock);
  // Turtle grass (grass-beds.ts): the map's alpha says from its middle down how thick a bed of it is. The map is read
  // astray by the noise, for its own dots are 0.6 m across and a bed's edge drawn by them ran straight; and the same
  // noise parts the bed into clumps, thin places and hollows blown bare. (The leaves are placed by these same lines,
  // written once more in grass-beds.ts: what is changed here is changed there, but for how each pattern goes far off.) Rock gives way to just what is dark with
  // leaves, so that no line of clean sand is left between the two; in the middle of a bed the hollows are sand.
  float grassBed = 0.0;
  vec3 grassCanopy = GREEN_CANOPY;
  if (waterDepth > GRASS_DEPTHS.x && waterDepth < GRASS_DEPTHS.y) {
    float stretches = groundNoise(xz * 0.37 + 14.0) - 0.5;
    float clumpsShown = patternShown(1.1);
    float tuftsShown = patternShown(3.1);
    float clumps = (groundNoise(xz * 1.1 + 77.0) - 0.5) * clumpsShown;
    float tufts = (groundNoise(xz * 3.1 + 31.0) - 0.5) * tuftsShown;
    vec2 strays = GRASS_STRAYS.x * vec2(stretches, groundNoise(xz.yx * 0.37 + 52.0) - 0.5) + GRASS_STRAYS.y * vec2(clumps, tufts);
    float bedHere = clamp(1.0 - texture2D(uReefMap, reefUv + strays / REEF_MAP_SPAN).a * 255.0 / 128.0, 0.0, 1.0);
    float density = 0.9 * bedHere - 0.5 + 1.8 * stretches + 1.5 * clumps + tufts;
    // (its edge is frayed finer than its clumps are: the last few leaves and the runners between them)
    float fraysShown = patternShown(7.3);
    density += 0.8 * (groundNoise(xz * 7.3 + 5.0) - 0.5) * fraysShown;
    float softer = softerCut(1.5, clumpsShown) + softerCut(1.0, tuftsShown) + softerCut(0.8, fraysShown);
    grassBed = smoothstep(-softer, 0.5 + softer, density) * smoothstep(0.0, 0.15, bedHere);
    grassCanopy = mix(BROWN_CANOPY, GREEN_CANOPY, smoothstep(-0.16, 0.12, clumps + 0.6 * stretches)) * (1.0 + 2.2 * tufts);
    hard *= 1.0 - max(smoothstep(0.0, 0.3, grassBed), smoothstep(0.9, 1.0, bedHere));
  }
  // (even solid reef keeps sand in its deepest holes)
  hard *= MOST_OF_A_REEF_IS_ROCK;

  // The sand. Close to a shore it is clean and the small waves comb it into ripples, lit on the side towards the
  // sun. Deeper it is lived in: shrimps and worms heap it into humps beside the pits they dig (the sea bed's
  // picture: its blue), more in one stretch and fewer in the next, and the sand they leave alone takes a
  // gold-brown film of algae that their fresh heaps stand out of pale. None of that by a reef, where fish keep
  // a halo of sand bare.
  float sandsPatches = groundNoise(xz * 0.21 + 17.0);
  float filmsPatches = groundNoise(xz * 0.13 + 63.0);
  vec3 sand = diffuseColor.rgb * (1.0 + SAND_VARIES * (sandsPatches - 0.5));
  #ifdef SWASH_KEPT
  // (what is always under the sea is as wet as what the waves have just left, and looks it until there is water enough
  // over it: at once as pale as dry sand, the first metre of the sea was a milky band beside a tan beach)
  sand *= mix(vec3(1.0), WET_SAND, (1.0 - wettedBySwash) * (1.0 - lagoonSide) * (1.0 - smoothstep(SOAKED_SAND.x, SOAKED_SAND.y, waterDepth)));
  #endif
  float livedIn = smoothstep(LIVED_IN_BELOW.x, LIVED_IN_BELOW.y, waterDepth)
    * mix(0.3, 1.0, smoothstep(0.3, 0.62, groundNoise(xz * 0.083 + 44.0))) * (1.0 - 0.85 * nearReef);
  // (where less lives, only the tallest humps stand, and no pits)
  float humpsFrom = mix(0.9, 0.0, livedIn);
  float humps = max(seaBed.b, humpsFrom);
  float humpsSunward = max(seaBedSunward.b, humpsFrom);
  sand *= clamp(1.0 + SAND_RELIEF * (humps - humpsSunward) * uDaylight, 0.6, 1.3);
  float freshHeap = smoothstep(0.42, 0.75, humps);
  // (and close to it is grains, light and dark: without them a floor a stride away was one soft blur)
  sand *= 1.0 + SEA_SANDS_GRAIN * sandsGrain * smoothstep(0.1, 0.6, waterDepth) * exp(-cameraDistance * 0.12);

  float filmGrows = smoothstep(FILM_BETWEEN.x, FILM_BETWEEN.y, filmsPatches + 0.3 * (stretch - 0.5))
    * smoothstep(0.9, 2.0, waterDepth) * (1.0 - smoothstep(9.0, 14.0, waterDepth)) * (1.0 - nearReef) * MOST_FILM;
  // (it lies in blotches a hand to an arm across, as the tufts and stains on Raiatea's lagoon sand do)
  // (Its blotches are the painted patchwork of the sea bed's picture, which on rock is turf: as noise cut at a
  // level they were an airbrushed stain with a speckle, and where they stopped the ripples a stencil's edge.
  // Far off, where the picture has faded, there is only how much of it there is. And each blotch is a gathering of
  // tufts, by the rock's fine grain, as on the Red Sea's sand: cut out by the patchwork alone, it had a coast like a
  // map's.)
  float tufts = FILMS_TUFTS.x * (bedFinely.a - SEA_BED_AVERAGES.a) + FILMS_TUFTS.y * max(rockGrain, -GRAIN_WITHOUT_CRACKS);
  float filmsBlotches = 1.0 - smoothstep(FILM_BLOTCHES.x + FILM_BLOTCHES.y * filmGrows,
    FILM_BLOTCHES.x + FILM_BLOTCHES.y * filmGrows + FILM_BLOTCHES.z, seaBed.g - tufts);
  float film = mix(filmsBlotches, filmGrows, floorBlurs) * step(0.004, filmGrows) * (1.0 - freshHeap);
  sand *= mix(vec3(1.0), FILM_ON_SAND, film);

  float ripplesHere = smoothstep(RIPPLES_BETWEEN.x, RIPPLES_BETWEEN.y, waterDepth)
    * (1.0 - smoothstep(RIPPLES_BETWEEN.z, RIPPLES_BETWEEN.w, waterDepth)) * (1.0 - 0.4 * film)
    * (1.0 - 0.8 * livedIn)
    * mix(RIPPLES_STRENGTH.x, RIPPLES_STRENGTH.y, smoothstep(RIPPLES_PATCHY.x, RIPPLES_PATCHY.y, 0.5 * (sandsPatches + filmsPatches)));
  // (the picture's slopes are along the shore and out from it: turned here to the world's east and south)
  vec2 outFromCentre = xz / max(fromCentre, 1.0);
  vec2 rippleSlope = sandRipples.x * vec2(-outFromCentre.y, outFromCentre.x) + sandRipples.y * outFromCentre;
  sand *= 1.0 + dot(rippleSlope, -towardsSun) * RIPPLE_SHADE * ripplesHere;

  // Rubble: broken coral, the stones' picture laid finer. Whole banks behind the crest; and at the foot of every
  // rock an apron of it (below, with the rock). None is scattered over open sand: thinned out, the picture shows
  // its largest pieces alone, and a few grey slabs on clean rippled sand is not what the photographs show.
  float rubble = RUBBLE_BANKS * rubbleBanks * smoothstep(0.3, 0.9, waterDepth);
  vec2 rubbleFrom = stonesShowFrom(rubble);
  float rubbleCover = coverOfThings(gravelTile, gravelInADot, rubbleFrom, rubble, rubble * GRAVEL_FULL_COVER, farOff);
  float rubbleTowardsSun = coverOfThings(gravelTileSunward, gravelInADot, rubbleFrom, rubble, rubble * GRAVEL_FULL_COVER, farOff);
  // (thickest, it is the whole bed as painted; and there a piece's rank stands for its height)
  float wholeBed = smoothstep(0.82, 0.98, rubble);
  float rubbleRelief = mix(rubbleCover - rubbleTowardsSun, BED_RELIEF * (gravelTile.a - gravelTileSunward.a), wholeBed);
  rubbleCover = max(rubbleCover, wholeBed);
  // (each piece pitted and stained in its own way: the rock's grain)
  vec3 rubblePieces = mix(gravelTile.rgb, GRAVEL_AVERAGE_COLOUR, floorBlurs) * (1.0 + RUBBLE_GRAIN * rockGrain);
  float sunOnRubble = RUBBLE_SHADOWS * (1.0 - farOff) * sunOnRelief;
  sand = mix(sand, rubblePieces * mix(DEAD_CORAL_TINT, OVERGROWN_RUBBLE, smoothstep(0.25, 0.8, rubble)), rubbleCover)
    * litAgainstSun(rubbleRelief, sunOnRubble);

  // A bed of turtle grass, from where its leaves are too fine to be seen one by one: dark canopy. (Among the leaves
  // there is only a little of it: the litter and the shade of a bed's floor.)
  float bedShows = grassBed * mix(BED_AMONG_LEAVES, 1.0,
    smoothstep(BED_FROM_AFAR.x, BED_FROM_AFAR.y, cameraDistance / (uCameraPosition.y > 0.0 ? BED_FROM_ABOVE_SEA : 1.0)));
  sand = mix(sand, grassCanopy, bedShows);

  // Rock: the reef's hard floor (the sea bed's picture). The sand floods it to a level: the more of the floor
  // is rock, the lower the sand lies in it, so that the edge of a reef is knobs of rock standing out of sand and
  // then gutters of sand running into rock, as the real edge is, and never a line.
  if (hard > 0.004) {
    vec3 looseSand = sand;
    // (the ground's noise at a few metres, which further down moves the level the sand lies at)
    float widelyShown = patternShown(0.6);
    float closelyShown = patternShown(2.1);
    float levelWanders = 0.5 * (groundNoise(xz * 0.6 + 9.0) - 0.5) * widelyShown
      + 0.25 * (groundNoise(xz * 2.1 + 2.0) - 0.5) * closelyShown;
    // (and here moves the cover along its ramp, so that one repeat of the picture is darker with turf and the
    // next paler with crust: solid reef seen from above was a lattice of the picture's own dark patches)
    float kind = seaBed.g + KIND_ON_CREST * crusted + KIND_VARIES * (stretch - 0.5) - KIND_IN_LAGOON * lagoonSide
      + KIND_WANDERS * levelWanders;
    vec3 rock = reefRock(kind, groundNoise(xz * 0.45 + 3.0), seaBed.r + ROCK_GRAIN * rockGrain);
    rock *= clamp(1.0 + ROCK_RELIEF * (seaBed.a - seaBedSunward.a) * uDaylight, 0.55, 1.35);
    // What coral covers is as dark or as pale as the coral is (the reef's map), and the rock between is barer for
    // it: so that the reef from the air is mottled over a stride or six, whether or not the corals themselves are
    // drawn. (Past where a patch of it is a dot or two there is only how much of it there is.)
    // (its edge is lace, cut by the noise at a stride and at a foot: colonies stand out from it, and bare rock runs in)
    float stridesShown = patternShown(0.92);
    float feetShown = patternShown(2.7);
    float strides = (groundNoise(xz * 0.92 + 14.0) - 0.5) * stridesShown;
    float feet = (groundNoise(xz * 2.7 + 77.0) - 0.5) * feetShown;
    float laceSofter = softerCut(0.9, stridesShown) + softerCut(0.8, feetShown);
    float living = smoothstep(CORAL_COVERS.x - laceSofter, CORAL_COVERS.y + laceSofter,
      reefHere.b + 0.9 * strides + 0.8 * feet + 0.25 * (seaBed.a - SEA_BED_AVERAGES.a));
    float coversTone = clamp(mix(0.5, reefHere.a * 2.0 - 1.0, smoothstep(0.0, 0.1, reefHere.b)) + 0.9 * feet + 0.5 * strides, 0.0, 1.0);
    float mottled = (1.0 - smoothstep(MOTTLED_WITHIN.x, MOTTLED_WITHIN.y, cameraDistance));
    rock *= mix(vec3(1.0), mix(BARE_ROCK, mix(DARK_COVER, PALE_COVER, coversTone), living), mottled);
    // (From far off the picture's knobs and gutters are too small to see, and the reef's edge would be the soft
    // outline of its broad pattern: a blot. A real reef's edge seen from the air is lace, with islands of rock
    // off it and bays of sand in it, so there the edge is cut by the ground's noise at a few metres.)
    float edgeSofter = softerCut(0.5, widelyShown) + softerCut(0.25, closelyShown);
    float rockFromAfar = ROCK_FROM_AFAR
      * smoothstep(REEFS_EDGE_FROM_AFAR.x - edgeSofter, REEFS_EDGE_FROM_AFAR.y + edgeSofter, hard + levelWanders);
    // (Near to, the same noise moves the level the sand lies at, most where the floor is half rock: so that each
    // repeat of the picture bares different knobs of it. With one level over a stretch of reef, the same knobs
    // stood out of the sand every 4 m, and from a few metres up the reef flat was a lattice of them.)
    float levelHere = clamp(hard + LEVEL_WANDERS * levelWanders * 4.0 * hard * (1.0 - hard), 0.0, 1.0);
    float rockCover = mix(coverOf(seaBed, levelHere, 1.0, 0.0, bedInADot), rockFromAfar, farOff);
    float sandLevel = 1.0 - levelHere;
    // At the rock's foot lies an apron of rubble: the floor a little under the sand's level, by the picture's own
    // heights, so that the apron has the rock's painted outline and ends as crisply. (As an amount that fell away
    // over some metres from a reef it was a grey halo with a soft edge, sprayed on.) In solid reef that is every
    // hole, and rubble fills them. Far off there is only how much of it there is.
    // (The more rock, the wider its apron: round a lone knob in open sand there is next to none. At one width
    // everywhere, a knob the size of a fist lay in a grey slab of rubble a stride across.)
    float apronWide = RUBBLE_APRON * smoothstep(0.0, 0.35, hard);
    float apronFrom = sandLevel - apronWide;
    float apron = mix(smoothstep(apronFrom - 0.015 - bedInADot, apronFrom + bedInADot, seaBed.a), apronWide, farOff)
      * smoothstep(0.3, 0.9, waterDepth);
    sand = mix(sand, rubblePieces * OVERGROWN_RUBBLE, apron)
      * litAgainstSun(apron * BED_RELIEF * (gravelTile.a - gravelTileSunward.a), sunOnRubble);
    // (the apron lies in shade against the rock)
    sand *= 1.0 - SAND_SHADED_AT_ROCK * smoothstep(sandLevel - 0.05 - bedInADot, sandLevel + bedInADot, seaBed.a) * (1.0 - farOff);
    // (cut at the level alone, a pocket of sand had an edge like a cut in paper)
    float dusted = SAND_ON_ROCK.y * (1.0 - farOff)
      * (1.0 - smoothstep(0.0, SAND_ON_ROCK.x + bedInADot, seaBed.a - sandLevel - SAND_ON_ROCK.z * rockGrain));
    sand = mix(sand, mix(rock, looseSand, dusted), rockCover);
  }
  diffuseColor.rgb = sand;

  // ---- Under water ----

  // The strip the waves run up and drain off (down to 20 cm below the still sea) is bare sand half the time, so the
  // underwater look starts below it: standingDepth is the depth of the water that is always there.
  // (with the sea drained, uDebugMode 5, the ground is drawn as if no water stood over it)
  float standingDepth = max(waterDepth - SEA_TINT_STARTS, 0.0) * step(uDebugMode, 4.5);
  // The light that reaches the floor is dimmer, and has lost its red with depth (light-under-sea.glsl). That is
  // all of the water that the floor draws on itself: what the water between it and an eye does to the look of it
  // is the sea's surface's to draw, for an eye above (water-veil.glsl), and the fog's, for an eye under water.
  diffuseColor.rgb *= lightLeftUnderSea(standingDepth, 1.0, uUnderWater);

  // The net of light that ripples throw on the sea floor (light-net.glsl). Ankle-deep water is too thin to bend the
  // light into a net, so it fades in between 10 and 80 cm; and where the swell breaks, the surface is too broken and
  // foamy to focus anything (the water shader also clouds the floor under foam).
  float fadeIn = smoothstep(0.1, mix(0.8, 0.45, lagoonSide), standingDepth);
  float lagoonShallows = 1.0 + 0.35 * lagoonSide * (1.0 - smoothstep(0.5, 2.5, standingDepth));
  float fadeWithDepth = exp(-waterDepth * 0.28);
  float surfBand = smoothstep(33.0, 40.0, metresOffshore) * (1.0 - smoothstep(50.0, 58.0, metresOffshore));
  float surfZone = surfBand * openSea(directionFromCentre);
  float notInSurf = 1.0 - 0.7 * surfZone;
  // strongest in the middle of the lagoon, gentler towards the outer reef
  float nearCentre = mix(NET_ON_OUTER_REEF, 1.0, exp(-length(groundPoint) * 0.012));
  float netLight = lightOfNet(smallWaves, lightNetRead, turnedLightNetRead, standingDepth,
    exp(-cameraDistance * 0.03))
    * fadeIn * lagoonShallows * netInWind(uWind) * fadeWithDepth * notInSurf * uDaylight * nearCentre
    // (and the bright and dark lines a wader's own wake throws: shaders/shared/wake-shape.glsl)
    + wakeLightAt(xz, standingDepth) * uDaylight;
  // (It is the sun's light: the sun alone is brightened by it, so that it is gone in a shadow, and under a cloud;
  // and a shadow under water is filled in a little: sunlight-under-water.ts.)
  netOfLight = netLight * sunThroughCloudHere;
  shadowFilledIn = shadowFilledAt(standingDepth);
}
#endif
// (the player's own shadow, on the land and on the sea floor: shaders/shared/own-shadow.glsl)
sunPastBody = sunPastOwnBody(groundPoint);

// A shadow on the ground is not as dark as the sun's absence alone would make it: the sunlit ground round it
// throws light back into it, pale sand most of all. (In photographs the shade of a palm on coral sand is two thirds
// as light as the sand beside it. With nothing thrown back ours was a third as light, and blue.)
float groundsBrightness = dot(diffuseColor.rgb, vec3(1.0 / 3.0));
shadowFilledIn = max(shadowFilledIn, GROUND_FILLS_SHADOWS * groundsBrightness);

// ---- The sea drained (uDebugMode 5) ----

#if !defined( INTO_SEA_PICTURE ) && !defined( ON_DRY_LAND )
// Lines of equal depth, a metre apart and every fifth bolder, to read the floor's shape by.
if (uDebugMode > 4.5 && waterDepth > 0.0) {
#ifdef CAN_MEASURE_ACROSS_A_PIXEL
  float pixelsFromLine = abs(fract(waterDepth + 0.5) - 0.5) / depthAcrossPixel;
  float pixelsFromBoldLine = abs(fract(waterDepth * 0.2 + 0.5) - 0.5) * 5.0 / depthAcrossPixel;
  float line = max(0.4 * (1.0 - smoothstep(0.5, 1.3, pixelsFromLine)),
    0.7 * (1.0 - smoothstep(1.0, 2.2, pixelsFromBoldLine)));
  diffuseColor.rgb *= 1.0 - line;
#endif
}
#endif
