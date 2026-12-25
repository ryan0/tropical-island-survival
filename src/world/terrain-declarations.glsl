// What the colouring of the ground (terrain-colour.glsl) needs from outside main(): its uniforms and varying, the
// chunks it calls, the noise its patterns are made of, and how much a ground tile's things cover and how they are
// lit.
// terrain.ts puts this in front of three.js's Lambert fragment shader. The chunks need the defines
// TERRAIN_FOOTPATHS (footpaths.glsl) and LAGOON_WIND_DIRECTION (lagwave.glsl), and groundNoise needs
// GROUND_NOISE_PERIOD (world-config.ts), all of which terrain.ts writes.
//
// Five things the colouring once worked out by arithmetic for every dot it reads from pictures, which Ryan's
// phone finds far cheaper: its noise (groundNoise, below), loose sand's relief (bedAt, below), the shore's shape
// (uShoreNow), the reef's cover (uReefCover) and the turf's broad patterns (uTurfPatterns). The pictures' own defines
// (GROUND_NOISE_PERIOD, REEF_COVER_SPAN, SHORE_ROUND_FROM, TURF_PICTURE_SPAN, TURF_WANDER_KEPT) come from terrain.ts.

uniform float uDebugMode;      // a debug switch: 5 drains the sea, to see its floor
uniform float uTime;       // seconds on the clock the waves run by
uniform float uSeaLevel;      // the height of the still sea surface
uniform float uUnderWater;    // 1 while the eye is under water
uniform float uDaylight;        // daylight, 0 at night to 1 by day
uniform float uGritAverage;   // the grit picture's average brightness (ground-grit.ts)
uniform float uWind;       // the wind's strength, 0 (none) to 1 (high)
uniform float uLightNetShare; // how much of the net of light is drawn: 1 but for a debug switch
uniform float uGroundSeenDotByDot; // 1, but 0 with the cost switch `ground by its corners` on
// the player's own body, for his shadow (shaders/shared/own-shadow.glsl)
uniform vec3 uBodyFoot;
uniform vec3 uBodyHead;
uniform float uOwnShadowShare;
uniform float uWakeShare;
// the wake of someone wading or swimming, which throws its own light on the floor (shaders/shared/wake-shape.glsl)
uniform vec4 uWakeSteps[WAKE_STEPS];
uniform vec4 uWakeWays[WAKE_STEPS];
uniform vec4 uWader;
uniform vec3 uCameraPosition;         // the camera's position
uniform vec3 uSunDirection;      // the unit vector towards the sun
uniform vec3 uMoonDirection;     // and towards the moon
uniform vec3 uSkyHorizon;         // the sky's colour at the horizon
uniform float uNight;             // 0 by day to 1 at night
uniform sampler2D uDetail;          // the detail texture (detail-texture.ts)
uniform sampler2D uCaustics;        // the caustics texture (caustics-texture.ts)
uniform sampler2D uCloudShadeMap;   // the map of the clouds' shadows
uniform sampler2D uReefMap;         // the map of the coral heads (reef-map.ts)
uniform sampler2D uGroundNoise;     // the noise the ground's patterns are made of (ground-noise.ts)
uniform sampler2D uShoreNow;        // the shore in each direction from the centre, and the swash on it (sea/swash-picture.ts)
uniform sampler2D uReefCover;       // what covers the reef's floor (reef-cover-picture.ts)
uniform sampler2D uTurfPatterns;    // the turf's broad patterns (turf-picture.ts)
uniform sampler2D uTreeCover;       // what stands over the ground (tree-cover-map.ts)

// The ground's big tiles: coral gravel and rubble seen from above, the trees' litter, creepers and seedlings
// (ground-tiles.ts), the reef's hard floor and lived-in sand (sea-bed/sea-bed-picture.ts), and loose dry sand's relief
// (ground-tiles/sand-tile.ts). Where the browser can, they are the layers of one picture (ground-tile-layers.ts: a
// shader may read 13 pictures on Ryan's phone, and with them apart this one read 16). Each is read through its function here and nowhere else.
#ifdef GROUND_TILES_LAYERED
// (as a plain picture is read, where nothing is said: this kind has to be told)
precision lowp sampler2DArray;
uniform sampler2DArray uGroundTiles;
vec4 gravelTileAt(vec2 at, float softer) { return texture(uGroundTiles, vec3(at, GRAVEL_LAYER), softer); }
// (The trees' litter, or what the sea leaves at the tide's line: one or the other at one place, so that both cost one reading.)
vec4 litterTileAt(vec2 at, bool isWrack, float softer) {
  return texture(uGroundTiles, vec3(at, isWrack ? WRACK_LAYER : LITTER_LAYER), softer);
}
vec4 lowPlantsTileAt(vec2 at) { return texture(uGroundTiles, vec3(at, LOW_PLANTS_LAYER)); }
// (The reef's floor under the sea, and loose dry sand's relief above it, one picture or the other at one place: two
// layers of one picture, so that both cost one reading.)
vec4 bedAt(vec2 at, bool isSeaFloor, float softer) {
  return texture(uGroundTiles, vec3(at, isSeaFloor ? SEA_BED_LAYER : SAND_LAYER), softer);
}
#else
uniform sampler2D uGravelTile;
uniform sampler2D uLitterTile;
uniform sampler2D uLowPlantsTile;
uniform sampler2D uSeaBed;
vec4 gravelTileAt(vec2 at, float softer) { return texture2D(uGravelTile, at, softer); }
vec4 litterTileAt(vec2 at, bool isWrack, float softer) { return texture2D(uLitterTile, at, softer); }
vec4 lowPlantsTileAt(vec2 at) { return texture2D(uLowPlantsTile, at); }
vec4 bedAt(vec2 at, bool isSeaFloor, float softer) {
  return isSeaFloor ? texture2D(uSeaBed, at) : vec4(0.5, 0.5, 0.5, 0.0);
}
#endif

varying vec3 vGroundPosition;   // this point's position in the world
// How far the place a dot's shadow is looked up at lies from the place its triangle has for it, in the shadow
// picture's own measure: nought, but where a dot shows another point of the ground than the one drawn
// (terrain-colour.glsl, "Where this point is"). terrain.ts adds it to three.js's own reckoning.
vec4 groundShadowShift = vec4(0.0);
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif

#include "../shaders/shared/turns"
#include "../shaders/shared/noise"

#include "footpaths"

#include "island-shape/shore"

#include "../shaders/shared/lagwave"

#include "../shaders/shared/light-net"
#include "../shaders/shared/sky-in-water"
#include "../shaders/shared/light-under-sea"
#include "../shaders/shared/seen-through-surface"
#include "../shaders/shared/wake-shape"
#include "../shaders/shared/own-shadow"
#include "../shaders/shared/reef-rock"

// The noise the ground's own patterns are made of, 0 to 1 with one rise and fall to a cell of p, as noise() gives:
// read from a picture of such noise (ground-noise.ts), where every call was worked out by arithmetic. On Ryan's
// phone that arithmetic, some fifty calls for a dot of turf, was the dearest thing the ground did, and a reading
// costs next to nothing. The picture repeats every GROUND_NOISE_PERIOD cells, and has no mipmaps, so that it may be
// read inside a branch.
float groundNoise(vec2 p) {
  return texture2D(uGroundNoise, p * (1.0 / GROUND_NOISE_PERIOD)).r;
}

// A pattern begins to go where a dot takes in the first of these of its cells, and is gone at the second; and how far the
// noise mostly strays from its middle.
const vec2 PATTERN_GOES = vec2(0.6, 1.8);
const float NOISE_STRAYS = 0.2;

// How much of the ground a dot shows, along its longer way (m): terrain-colour.glsl measures it before it draws anything.
float groundInADot = 0.0;
vec2 groundStepX = vec2(0.0);   // the same, as the ways from this dot to the next across the picture and up it
vec2 groundStepY = vec2(0.0);

// How much of a pattern of so many cells a metre a dot can still show: 1, all of it, to 0 where one dot takes in cells of
// it. (The noise has no smaller copies of itself to be read far off. Seen from a beach at a slant, in the half-sized
// picture of what is under the sea, a dot is a stride of the floor long: it caught one point of a pattern as fine as a
// hand and another at the next step, and the edges of the turtle grass and the reef were blocks that crawled.)
float patternShown(float cellsAMetre) {
  return 1.0 - smoothstep(PATTERN_GOES.x, PATTERN_GOES.y, groundInADot * cellsAMetre);
}

// Where a pattern is cut at a level, how much softer the cut is for the part of it that no longer shows: a dot then takes
// in both sides of many small edges. strength: how strongly the pattern has a say in what is cut.
float softerCut(float strength, float shown) {
  return NOISE_STRAYS * strength * (1.0 - shown);
}

// Three octaves of it, as fbm() is of noise(): each at twice the frequency and half the strength of the last,
// turned so that the octaves' grids never line up.
float groundFbm(vec2 p) {
  mat2 nextOctave = mat2(1.6, 1.2, -1.2, 1.6);
  vec2 second = nextOctave * p + vec2(3.1, 1.7);
  vec2 third = nextOctave * second + vec2(3.1, 1.7);
  return (0.5 * groundNoise(p) + 0.25 * groundNoise(second) + 0.125 * groundNoise(third)) / 0.875;
}

#include "swash-on-sand"

// How much of a spot the things in a ground tile cover (ground-tiles.ts). tile: the tile as read there, whose alpha
// is each thing's rank, so that the higher the threshold the fewer show. amount: how thickly they lie, 0 (none) to
// 1 (as thick as the tile was painted). fullCover: the share of the tile its things cover when all show. farOff: 0
// near the eye, where single things show, to 1 where the picture has blurred to its average and only how much
// there is of it can be told. (A thing shows whole or not at all, but for those whose rank lies within a
// thirtieth of the threshold: with a fourteenth, one leaf in a dozen lay on the sand as a grey ghost of itself.)
float coverOf(vec4 tile, float amount, float fullCover, float farOff, float softer) {
  float threshold = 1.0 - amount;
  float things = smoothstep(threshold - softer, threshold + 0.03 + softer, tile.a);
  return mix(things, amount * fullCover, farOff) * step(0.004, amount);
}
// The rank above which the things of a tile show where they lie so thickly, and what the margins about it are multiplied by:
// the stones', whose ranks go by equal steps, and all others', whose ranks go by equal ratios (ground-tiles/thing-ranks.ts).
vec2 stonesShowFrom(float amount) { return vec2(1.0 - amount, 1.0); }
vec2 thingsShowFrom(float amount) { return vec2(exp2(-THINGS_RANKS_OCTAVES * amount)); }

// The same with its things' outlines smooth. showFrom: one of the above. inADot is how much the tile's alpha changes over a dot
// there (howFastItChanges). Cut all or nothing, dot by dot, a fallen leaf a few steps off was a stack of little blocks, and
// crawled as the eye went by.
// (Hardly any lower than the threshold: a thing left out would show as an outline of itself.)
const float OUTLINE_BELOW = 0.08;
float howFastItChanges(vec4 tile) {
  return min(0.5 * fwidth(tile.a), 0.4);
}
float coverOfThings(vec4 tile, float inADot, vec2 showFrom, float amount, float averageCover, float farOff) {
  float things = smoothstep(showFrom.x - min(inADot, OUTLINE_BELOW * showFrom.y), showFrom.x + 0.03 * showFrom.y + inADot, tile.a);
  return mix(things, averageCover, farOff) * step(0.004, amount);
}

// The average cover of things that gather in clumps with gaps between, for where they have blurred to it. clump: how high this
// spot stands among the clumps, 0 to 1 (rankOfClump). (Averaged evenly, a mat of creepers from the air was an olive stain.)
const float CLUMPS_EDGE = 0.22;
float coverInClumps(float amount, float fullCover, float clump) {
  return fullCover * smoothstep(1.0 - amount - CLUMPS_EDGE, 1.0 - amount + CLUMPS_EDGE, clump);
}

// A pattern made of noise as clumps to gather things by: spread over 0 to 1, for noise added up keeps near its middle;
// and all of it at its middle where one dot takes in cells of it (so many to a metre).
float rankOfClump(float pattern, float cellsAMetre) {
  return mix(0.5, smoothstep(0.24, 0.76, pattern), patternShown(cellsAMetre));
}

// How much of a spot lies in the shadow of the things in a ground tile: tileSunward is the tile a shadow's length towards the
// sun, read SHADOWS_SOFTER steps down its mipmaps. (Cut out as sharply as the thing itself, a shadow was a grey copy of it
// lying beside it, as under a sticker.)
const float SHADOWS_SOFTER = 1.6;
const float SHADOWS_EDGE = 0.3;
float inShadowOfThings(vec4 tileSunward, vec2 showFrom, float amount) {
  return smoothstep(showFrom.x - SHADOWS_EDGE * showFrom.y, showFrom.x + SHADOWS_EDGE * showFrom.y, tileSunward.a)
    * step(0.004, amount);
}

// How a thing lying on the ground is lit against the sun. relief: how much more of this spot its picture covers
// than of the spot a shadow's length towards the sun, -1 to 1: above nothing on a thing's sunward edge, which
// catches the light, and below it on the ground behind a thing, in its shadow. strength: 0 to 1. Returns what to
// multiply the colour by.
float litAgainstSun(float relief, float strength) {
  return 1.0 + strength * (0.12 * max(relief, 0.0) + 0.32 * min(relief, 0.0));
}

// A place on the ground as the sea bed's picture is laid: turned, so that it never repeats in step with the
// stones' picture.
vec2 laidTurned(vec2 p) {
  return vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6);
}
// (and a slope read from it, back in the world's own directions)
vec2 laidTurnedBack(vec2 slope) {
  return vec2(slope.x * 0.8 - slope.y * 0.6, slope.x * 0.6 + slope.y * 0.8);
}
