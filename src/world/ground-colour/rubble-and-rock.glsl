// What stands on the sea floor's sand: banks of rubble, the dark canopy of the grass beds, and the reef's rock with an apron
// of rubble at its foot. The sand floods the rock to a level: the more of the floor is rock, the lower the sand lies in it,
// so that the edge of a reef is knobs of rock standing out of sand and then gutters of sand running into rock, as the real
// edge is, and never a line.
//
// Goes by reef-layout.glsl, grass-bed.glsl and sea-sand.glsl. Changes sand.

// How thickly rubble lies in a bank behind the crest. A lone piece of dead coral is bleached (its colour is multiplied by
// the first tint); where it lies thick it is grey-brown under a fuzz of algae.
const float RUBBLE_BANKS = 1.0;
const vec3 DEAD_CORAL_TINT = vec3(1.16, 1.15, 1.11);
const vec3 OVERGROWN_RUBBLE = vec3(1.06, 1.03, 0.95);
// (how strongly the rock's grain marks each piece)
const float RUBBLE_GRAIN = 0.8;
// (a piece throws less of a shadow under water, where the light comes from all round: this much of the land's)
const float RUBBLE_SHADOWS = 0.8;
// (the apron at a rock's foot: this share of the floor at most, next under the level the sand lies at)
const float RUBBLE_APRON = 0.14;

// A bed of grass: how much of its canopy's dark there is among its leaves (the litter and the shade of its floor), and
// from how far there is all of it, the leaves being too fine to be seen one by one (m). For an eye above the sea the leaves
// are gone sooner, so all of it is that much nearer (sea-plants-config.ts).
const float BED_AMONG_LEAVES = 0.2;
const vec2 BED_FROM_AFAR = vec2(5.0, 14.0);
const float BED_FROM_ABOVE_SEA = 0.5;

// The rock: how strongly the grain and the slopes of it are lit and shaded.
const float ROCK_GRAIN = 0.818;
const float ROCK_RELIEF = 2.2;
// How far along the ramp of its cover (shaders/shared/reef-rock.glsl) the crest's rock is moved, which is paler and
// pinker; how far one stretch of reef differs from the next; how far back the lagoon's is moved, where little of the pink
// crust grows and the rock lies under turf and silt; and how far it wanders over a few metres.
const float KIND_ON_CREST = 0.2;
const float KIND_VARIES = 0.3;
const float KIND_IN_LAGOON = 0.12;
const float KIND_WANDERS = 0.7;
// Living coral's cover, painted on the rock by the reef's map: from this much of it to this much the paint comes in; what
// the rock's colour is multiplied by under dark cover, under pale cover and where it is bare; and it is let go between
// these distances from the eye (m).
const vec2 CORAL_COVERS = vec2(0.16, 0.46);
const vec3 DARK_COVER = vec3(0.38, 0.41, 0.34);
const vec3 PALE_COVER = vec3(1.0, 0.92, 0.66);
const vec3 BARE_ROCK = vec3(1.22, 1.19, 1.15);
const vec2 MOTTLED_WITHIN = vec2(160.0, 420.0);

// Where rock meets sand. How dark the sand lies at its foot. The lowest of the rock that stands out is dusted with sand: up
// to so far over the sand's level (of the picture's heights), so much of it at most, and how far the rock's grain breaks
// that up into drifts and specks.
const float SAND_SHADED_AT_ROCK = 0.22;
const vec3 SAND_ON_ROCK = vec3(0.2, 0.7, 0.1);
// How far the level the sand lies at in the rock wanders over a few metres, as a share of the floor.
const float LEVEL_WANDERS = 1.1;
// From far off a reef is this much rock and the rest the sand in its holes and gutters, which the eye no longer picks out;
// and its edge is cut between these two values of the share of rock, with the noise added.
const float ROCK_FROM_AFAR = 0.8;
const vec2 REEFS_EDGE_FROM_AFAR = vec2(0.36, 0.6);

// Rubble: broken coral, the stones' picture laid finer. (None is scattered over open sand: thinned out, the picture shows
// its largest pieces alone, and a few grey slabs on clean rippled sand is not what the photographs show.)
float rubble = RUBBLE_BANKS * rubbleBanks * smoothstep(0.3, 0.9, waterDepth);
vec2 rubbleFrom = stonesShowFrom(rubble);
float rubbleCover = coverOfThings(gravelTile, gravelInADot, rubbleFrom, rubble, rubble * GRAVEL_FULL_COVER, farOff);
float rubbleTowardsSun = coverOfThings(gravelTileSunward, gravelInADot, rubbleFrom, rubble,
  rubble * GRAVEL_FULL_COVER, farOff);
// (thickest, it is the whole bed as painted; and there a piece's rank stands for its height)
float wholeBed = smoothstep(0.82, 0.98, rubble);
float rubbleRelief = mix(rubbleCover - rubbleTowardsSun, BED_RELIEF * (gravelTile.a - gravelTileSunward.a), wholeBed);
rubbleCover = max(rubbleCover, wholeBed);
vec3 rubblePieces = mix(gravelTile.rgb, GRAVEL_AVERAGE_COLOUR, floorBlurs) * (1.0 + RUBBLE_GRAIN * rockGrain);
float sunOnRubble = RUBBLE_SHADOWS * (1.0 - farOff) * sunOnRelief;
sand = mix(sand, rubblePieces * mix(DEAD_CORAL_TINT, OVERGROWN_RUBBLE, smoothstep(0.25, 0.8, rubble)), rubbleCover)
  * litAgainstSun(rubbleRelief, sunOnRubble);

float bedShows = grassBed * mix(BED_AMONG_LEAVES, 1.0,
  smoothstep(BED_FROM_AFAR.x, BED_FROM_AFAR.y, cameraDistance / (uCameraPosition.y > 0.0 ? BED_FROM_ABOVE_SEA : 1.0)));
sand = mix(sand, grassCanopy, bedShows);

if (hard > 0.004) {
  vec3 looseSand = sand;
  // (the ground's noise at a few metres, which further down moves the level the sand lies at)
  float widelyShown = patternShown(0.6);
  float closelyShown = patternShown(2.1);
  float levelWanders = 0.5 * (groundNoise(xz * 0.6 + 9.0) - 0.5) * widelyShown
    + 0.25 * (groundNoise(xz * 2.1 + 2.0) - 0.5) * closelyShown;
  // (and here moves the cover along its ramp, so that one repeat of the picture is darker with turf and the next paler with
  // crust: solid reef seen from above was a lattice of the picture's own dark patches)
  float kind = seaBed.g + KIND_ON_CREST * crusted + KIND_VARIES * (stretch - 0.5) - KIND_IN_LAGOON * lagoonSide
    + KIND_WANDERS * levelWanders;
  vec3 rock = reefRock(kind, groundNoise(xz * 0.45 + 3.0), seaBed.r + ROCK_GRAIN * rockGrain);
  rock *= clamp(1.0 + ROCK_RELIEF * (seaBed.a - seaBedSunward.a) * uDaylight, 0.55, 1.35);

  // What coral covers is as dark or as pale as the coral is (the reef's map), and the rock between is barer for it: so that
  // the reef from the air is mottled over a stride or six, whether or not the corals themselves are drawn. (Past where a
  // patch of it is a dot or two there is only how much of it there is.) Its edge is lace, cut by the noise at a stride and
  // at a foot: colonies stand out from it, and bare rock runs in.
  float stridesShown = patternShown(0.92);
  float feetShown = patternShown(2.7);
  float strides = (groundNoise(xz * 0.92 + 14.0) - 0.5) * stridesShown;
  float feet = (groundNoise(xz * 2.7 + 77.0) - 0.5) * feetShown;
  float laceSofter = softerCut(0.9, stridesShown) + softerCut(0.8, feetShown);
  float living = smoothstep(CORAL_COVERS.x - laceSofter, CORAL_COVERS.y + laceSofter,
    reefHere.b + 0.9 * strides + 0.8 * feet + 0.25 * (seaBed.a - SEA_BED_AVERAGES.a));
  float coversTone = clamp(mix(0.5, reefHere.a * 2.0 - 1.0, smoothstep(0.0, 0.1, reefHere.b))
    + 0.9 * feet + 0.5 * strides, 0.0, 1.0);
  float mottled = (1.0 - smoothstep(MOTTLED_WITHIN.x, MOTTLED_WITHIN.y, cameraDistance));
  rock *= mix(vec3(1.0), mix(BARE_ROCK, mix(DARK_COVER, PALE_COVER, coversTone), living), mottled);

  // (From far off the picture's knobs and gutters are too small to see, and the reef's edge would be the soft outline of its
  // broad pattern: a blot. A real reef's edge seen from the air is lace, with islands of rock off it and bays of sand in it,
  // so there the edge is cut by the ground's noise at a few metres.)
  float edgeSofter = softerCut(0.5, widelyShown) + softerCut(0.25, closelyShown);
  float rockFromAfar = ROCK_FROM_AFAR
    * smoothstep(REEFS_EDGE_FROM_AFAR.x - edgeSofter, REEFS_EDGE_FROM_AFAR.y + edgeSofter, hard + levelWanders);
  // (Near to, the same noise moves the level the sand lies at, most where the floor is half rock: so that each repeat of the
  // picture bares different knobs of it. With one level over a stretch of reef, the same knobs stood out of the sand every
  // 4 m.)
  float levelHere = clamp(hard + LEVEL_WANDERS * levelWanders * 4.0 * hard * (1.0 - hard), 0.0, 1.0);
  float rockCover = mix(coverOf(seaBed, levelHere, 1.0, 0.0, bedInADot), rockFromAfar, farOff);
  float sandLevel = 1.0 - levelHere;

  // The apron of rubble is the floor a little under the sand's level, by the picture's own heights, so that it has the rock's
  // painted outline and ends as crisply. (As an amount that fell away over some metres from a reef it was a grey halo.) In
  // solid reef that is every hole, and rubble fills them. Far off there is only how much of it there is.
  // (The more rock, the wider its apron: at one width everywhere, a knob the size of a fist lay in a grey slab of rubble a
  // stride across.)
  float apronWide = RUBBLE_APRON * smoothstep(0.0, 0.35, hard);
  float apronFrom = sandLevel - apronWide;
  float apron = mix(smoothstep(apronFrom - 0.015 - bedInADot, apronFrom + bedInADot, seaBed.a), apronWide, farOff)
    * smoothstep(0.3, 0.9, waterDepth);
  sand = mix(sand, rubblePieces * OVERGROWN_RUBBLE, apron)
    * litAgainstSun(apron * BED_RELIEF * (gravelTile.a - gravelTileSunward.a), sunOnRubble);
  sand *= 1.0 - SAND_SHADED_AT_ROCK
    * smoothstep(sandLevel - 0.05 - bedInADot, sandLevel + bedInADot, seaBed.a) * (1.0 - farOff);
  // (cut at the level alone, a pocket of sand had an edge like a cut in paper)
  float dusted = SAND_ON_ROCK.y * (1.0 - farOff)
    * (1.0 - smoothstep(0.0, SAND_ON_ROCK.x + bedInADot, seaBed.a - sandLevel - SAND_ON_ROCK.z * rockGrain));
  sand = mix(sand, mix(rock, looseSand, dusted), rockCover);
}
