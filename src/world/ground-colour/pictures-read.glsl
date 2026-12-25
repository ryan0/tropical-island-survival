// The pictures the ground is coloured from, all read here at one place: they have mipmaps, and so may not be read inside a
// branch (docs/DEVICE_NOTES.md). What each holds is said where it is made (ground-tiles/, sea-bed/, ground-grit.ts).
//
// Goes by what point-shown.glsl sets. Sets grit, grains, broadGrit and sandsGrain; the tiles of stones, litter (or
// wrack: isWrack) and low plants, how fast each changes over a dot, and the first two a shadow's length towards the sun;
// seaBed and its like (or looseSandHere and its like, on land), rockGrain, bedInADot and floorBlurs; the sand's ripples;
// and the net of light.

// How strongly the light and dark of the sand's grains shows, at the feet.
const float GRAINS_SHOW = 2.0;
// (The grit's picture, whose dots are 14 mm, goes where a dot of the screen is this much of the ground (m) and less: drawn
// larger than it is, its dots were soft smears, and the sand at the feet was plaster.)
const vec2 GRIT_FROM = vec2(0.001, 0.005);

// Loose sand's picture laid this many metres across, for the beach's rolls, and read so many steps down its mipmaps: laid
// so large, a scuff's crisp wall was a giant's.
const float SAND_ROLLS_SPAN = 21.0;
const float SAND_ROLLS_SOFTER = 3.0;

// The picture of litter is the sea's wrack where the ground is lower than this, give or take half the second number (m).
const float WRACK_BELOW = 1.3;
const float WRACK_EDGE_WANDERS = 0.4;
// (read so many steps down its mipmaps: its finest crumbs are one dot of the screen two steps away, and flickered)
const float WRACK_SOFTER = 0.8;

// How high rubble, stones, litter and wrack stand off the ground, in centimetres, for the shadows they throw; and the
// lowest sun those are worked out for (the upward part of the unit vector towards it): lower, they would be endless.
// (The stones by less than their thickness: they are round, and the shadow starts under the stone's own side. By more,
// each stone or leaf had a whole grey copy of itself lying free beside it.)
const float RUBBLE_STANDS = 2.5;
const float STONES_STAND = 1.1;
const float LITTER_STANDS = 0.5;
const float WRACK_STANDS = 0.4;
const float LOWEST_SUN_FOR_SHADOWS = 0.3;
// (And the shadow of a leaf or a straw is never moved further from it than this, m, however low the sun: moved further
// than a straw is thick, it left bright sand between, and the straw hovered.)
const float LYING_SHADOWS_REACH = 0.006;

// Rubble: the stones' picture is laid at this scale below this depth (m).
const float RUBBLE_SCALE = 0.7;
const float RUBBLE_BELOW = 0.12;
// The rock's grain close to: the sea bed's picture read this many times finer.
const float GRAIN_FINER = 5.3;
// The sea bed's picture is read again this far towards the sun (m), for its slopes; and its own marks show within the
// first distance of the eye and have faded to its averages by the second (m).
const float SLOPE_READ_OVER = 0.03;
const vec2 SEA_BED_SHOWS_WITHIN = vec2(14.0, 46.0);

// The sand ripples' picture is laid round the atoll this many times: on the ocean's reef, in the lagoon, and round the
// islet in the lagoon's middle, which is whatever lies within this many metres of the centre (whole numbers, so that the
// picture meets itself: each makes a repeat about as long along the shore as it is across).
const vec3 RIPPLES_GO_ROUND = vec3(600.0, 200.0, 64.0);
const float RIPPLES_ROUND_ISLET_WITHIN = 45.0;
// Their lines wander along the shore, by so much of the picture's span and so many times to each round of it (which must
// come to whole numbers of times round the atoll): straight, they were a fingerprint.
const vec2 RIPPLES_WANDER_BY = vec2(0.1, 0.045);
const vec2 RIPPLES_WANDER = vec2(0.25, 0.625);

// The net of light that ripples throw on the sea floor (light-net.glsl). The same readings give the lace of the foam on
// the lagoon's sand.
#ifndef ON_DRY_LAND
vec2 lightNetUv = lightNetUvAt(xz, uTime);
vec4 smallWaves = texture2D(uDetail, smallWavesUvAt(lightNetUv, uTime));
vec2 lightNetWobble = netWobbleOf(smallWaves);
#endif

// Grit: the material's own map, which three.js has already read into texelColor. Every part after this replaces the colour
// outright, so the speckle is put back at the end; it fades out with distance. It is read twice: grain close up, and the
// same picture four times larger for mottling further off.
float fineGrit = (texelColor.g - uGritAverage) * exp(-cameraDistance * 0.02)
  * smoothstep(GRIT_FROM.x, GRIT_FROM.y, groundInADot);
float broadGrit = texture2D(map, vUv * 0.23 + 0.37).g - uGritAverage;
float coarseGrit = broadGrit * 0.10 * exp(-cameraDistance * 0.006);

// What lies on the ground (ground-tiles.ts). Each is laid at an angle of its own, so that the three never repeat together.
vec2 onGround = xz;
// (Under the sea the picture of stones is the reef's rubble, laid finer: broken coral is small lumps and sticks, packed
// close, where a storm beach has cobbles. The two scales meet a little under the waterline, where neither shows.)
float asRubble = mix(1.0, RUBBLE_SCALE, step(RUBBLE_BELOW, waterDepth));
vec4 gravelTile = gravelTileAt(onGround / (GRAVEL_TILE_SPAN * asRubble), 0.0);
float gravelInADot = howFastItChanges(gravelTile);
#ifndef INTO_SEA_PICTURE
// (Up to the top of the last tide's line, an edge that wanders, it is what the sea leaves; above it, what the trees drop.)
bool isWrack = height + WRACK_EDGE_WANDERS * broadGrit < WRACK_BELOW;
float litterSpan = isWrack ? WRACK_TILE_SPAN : LITTER_TILE_SPAN;
vec4 litterTile = litterTileAt(
  vec2(onGround.x * 0.8 - onGround.y * 0.6, onGround.x * 0.6 + onGround.y * 0.8) / litterSpan,
  isWrack, isWrack ? WRACK_SOFTER : 0.0);
float litterInADot = howFastItChanges(litterTile);
vec4 lowPlantsTile = lowPlantsTileAt(
  vec2(onGround.x * 0.6 + onGround.y * 0.8, onGround.y * 0.6 - onGround.x * 0.8) / LOW_PLANTS_TILE_SPAN + 0.37);
float lowPlantsInADot = howFastItChanges(lowPlantsTile);
#endif
// (The stones and the litter are read once more, a shadow's length towards the sun: a thing that stands a finger's breadth
// off the ground throws a shadow behind it and catches the light on its sunward edge, and without that a painted stone is
// a stain.)
vec2 shadowOfACentimetre = 0.01 * uSunDirection.xz / max(uSunDirection.y, LOWEST_SUN_FOR_SHADOWS);
vec2 stonesSunward = onGround + shadowOfACentimetre
  * mix(STONES_STAND, RUBBLE_STANDS * RUBBLE_SCALE, step(RUBBLE_BELOW, waterDepth));
vec4 gravelTileSunward = gravelTileAt(stonesSunward / (GRAVEL_TILE_SPAN * asRubble),
  SHADOWS_SOFTER * (1.0 - step(RUBBLE_BELOW, waterDepth)));

// The sea bed (sea-bed/sea-bed-picture.ts): read here; a little towards the sun, for the slope of each thing on it; and
// much finer, for the rock's grain close to. Above the water's edge the three readings are of loose sand's relief instead
// (bedAt): here, for its scuffs; laid far larger, for the rolls of the whole beach; and finer, for its grains.
#if defined( INTO_SEA_PICTURE )
const bool isSeaFloor = true;
#elif defined( ABOVE_STILL_SEA )
const bool isSeaFloor = false;
#else
bool isSeaFloor = waterDepth > 0.0;
#endif
vec2 onSeaBed = laidTurned(onGround) / SEA_BED_SPAN;
vec4 seaBed = bedAt(onSeaBed, isSeaFloor, 0.0);
// (how much its height changes over a dot, by which whatever is cut out at a level of it is softened: rock standing out
// of sand had an edge of blocks, that crawled as the eye went by)
#ifdef CAN_MEASURE_ACROSS_A_PIXEL
float bedInADot = 0.7 * fwidth(seaBed.a);
#else
float bedInADot = 0.0;
#endif
vec4 seaBedSunward = bedAt(isSeaFloor
    ? onSeaBed + laidTurned(towardsSun) * (SLOPE_READ_OVER / SEA_BED_SPAN)
    : onGround / SAND_ROLLS_SPAN,
  isSeaFloor, isSeaFloor ? 0.0 : SAND_ROLLS_SOFTER);
vec4 bedFinely = bedAt(onSeaBed * GRAIN_FINER + 0.31, isSeaFloor, 0.0);
float rockGrain = bedFinely.r - SEA_BED_AVERAGES.r;
// (The grains of the sand itself, light and dark. On land it is the same reading again, and costs a hundredth of the
// frame: asked for only under the sea and near the eye, in a branch, it cost more.)
vec4 sandFinely = bedAt(onSeaBed * GRAIN_FINER + 0.31, false, 0.0);
float sandsGrain = sandFinely.b - 0.5;
float grains = sandsGrain * GRAINS_SHOW * exp(-cameraDistance * 0.3);
float grit = (fineGrit + coarseGrit + grains) * (1.0 - 0.75 * smoothstep(0.0, 0.5, waterDepth));
vec4 looseSandHere = seaBed;
vec4 looseSandRolls = seaBedSunward;
// (From far off or high above, a picture's own marks show its repeat as a lattice over the whole reef: there it fades to
// its averages, and the floor's broad patterns alone are left.)
float floorBlurs = smoothstep(SEA_BED_SHOWS_WITHIN.x, SEA_BED_SHOWS_WITHIN.y, cameraDistance);
seaBed = mix(seaBed, SEA_BED_AVERAGES, floorBlurs);
seaBedSunward = mix(seaBedSunward, SEA_BED_AVERAGES, floorBlurs);

// The ripples that small waves leave in the sand of a shallow floor, as slopes: the red and the blue of the grit's own
// picture (sand-ripples.ts). Their ridges lie along the shore, since waves turn to run in on it wherever they come from:
// so the picture is laid round the atoll's centre, its ridges circles about it, which every shore here follows nearly
// enough. It goes a whole number of times round, to meet itself, and at each of three distances its own number, so that
// it is little stretched along its ridges; the three change over where the lagoon is too deep for ripples, and on land.
// (By the distance from the centre, which is exact, and not from the shore: the shore's picture goes by steps of a few
// centimetres, and the ridges kinked at every step.)
// (The direction from the centre jumps a whole turn along the line due west of it, where the card, which blurs a picture by
// how fast its coordinates change from dot to dot, would blur the ripples to nothing along a hairline. So the picture is
// read a second time by a direction that jumps due east instead, and each reading is used away from its own jump.)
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
#ifndef ABOVE_STILL_SEA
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

// The net itself, read twice, the second time turned and finer, so that no repeat shows.
#ifndef ON_DRY_LAND
vec4 lightNetRead = texture2D(uCaustics, lightNetUv + lightNetWobble);
vec4 turnedLightNetRead = texture2D(uCaustics, turnedNetUvAt(lightNetUv, lightNetWobble));
float lightNet = lightNetRead.a;
float turnedLightNet = turnedLightNetRead.a;
#endif
