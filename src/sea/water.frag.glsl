// The colour of the sea: ripples, the sky, clouds, sun and moon mirrored in them, the colour of the water itself by
// how much of it the eye looks through, the light through a wave's thin top, foam and lace, white horses in a high
// wind, the small waves on the lagoon's beaches, foam round rocks in the surf, the clouds' shadows, haze, and the
// surface seen from under water.
//
// One shader colours six sheets of water (water-materials.ts, water.ts, breaker.ts):
//   the wave mesh             IS_FLAT_SHEET 0, IS_SHORE_BAND 0   the ring round the ocean beach, moved by water.vert.glsl
//   the open sea              IS_FLAT_SHEET 0, IS_SHORE_BAND 0   the same out past the reef, where no wave breaks
//   the breaker's own mesh    IS_FLAT_SHEET 0, IS_SHORE_BAND 0   the strip round a breaking wave's crest, moved by
//                                               breaker.vert.glsl; the wave mesh leaves it out
//   the far sea               IS_FLAT_SHEET 1, IS_SHORE_BAND 0   flat from the wave mesh out to the horizon
//   the lagoon                IS_FLAT_SHEET 0, IS_SHORE_BAND 0   moved by the wind's chop alone (water.vert.glsl); at the inlet it is one
//                                               sheet of water with the wave mesh, and is coloured as that is
//   the lagoon's shore band   IS_FLAT_SHEET 0, IS_SHORE_BAND 1   lifted into small waves too in a high wind, by lagoon-shore-band.vert.glsl
// Each is compiled with only what it can show: WATER_IS_LAGOON for the last two, WATER_STANDS_STEEP for the two meshes whose water can stand steep,
// and WATER_IS_BREAKER for the breaker's (the materials' defines); those two read the foam that lies on the sea from
// the picture of it (WATER_KEEPS_FOAM, foam-picture.ts). All read the ground's height and the
// shore from pictures (WATER_FLOOR_FROM_PICTURE, WATER_SHORE_FROM_PICTURE), where the formulas were worked out
// for every dot: a debug switch goes back to each formula, to compare. Other debug switches draw the wave mesh in
// one colour (WATER_BARE), end the colouring part-way (WATER_STOPS_AFTER_...) or leave a part of it out
// (WATER_WITHOUT_...), to read from the frame rate what each costs (docs/DEVICE_NOTES.md).
//
// Needs
//   the uniforms and varyings below, and three.js's cameraPosition (given to every ShaderMaterial);
//   these defines, which water-materials.ts writes from the configs:
//     WATER_SWELL, LONG_SWELL_SLOPE   the swell's trains (sea-config.ts)
//     REEF_MAP_SPAN                   the side of the square about the atoll's centre that the reef's map covers
//     OBSTACLE_FOAM_REACH, OBSTACLE_FOAM_REACH_BY_RADIUS   how far beyond its edge a thing in the surf has foam
//                                     (water-config.ts)
//     FLOOR_HEIGHT_SPAN               the side of the square that the picture of the ground's height covers
//     SHORE_ROUND_FROM                the radius the shore's picture measures the shoreline from (sea-config.ts)
//     CLOUD_SHADE_SPAN_M              the side of the square that the map of the clouds' shadows covers
//     USUAL_WIND                      the island's usual breeze (sky-config.ts): the ripples are as strong as they
//                                     were tuned at this wind
//     BAND_UP_BEACH                   how far up the beach the lagoon's shore band reaches (water-config.ts)
//     BAND_SHOWN_WITHIN               the band is drawn within this distance of the eye (water-config.ts)
//     LAGOON_WIND_DIRECTION           which lagwave.glsl uses;
//   from the chunks it includes: hash, noise and fbm (noise.glsl); islandR, reefShare, landW, hgt, sandbankX,
//     sandbankZ, REEF_BEGINS and SEA_FLOOR_DEPTH (island-shape/island.glsl and shore.glsl); WIND_DIR, LW_T,
//     LAGOON_WAVES_FROM_WIND, lagExposure, lagWave and lagFoam (lagwave.glsl); skyGradient and sunsBroadGlow
//     (sky/sky-gradient.glsl).

// Seconds on the clock.
uniform float uTime;
// How big the groundswell (x) and the windswell (y) are now, as shares of their usual size (sea-state.ts).
uniform vec2 uSwellStrengths;
// 0 by day .. 1 at night.
uniform float uNight;
// Daylight: 0 with the sun at the horizon .. 1 in full day.
uniform float uDaylight;
// The height of the still sea surface.
uniform float uSeaLevel;
// The water's own colour for an eye under it.
uniform vec3 uUnderWaterColour;
// A debug switch: 0 normal, 1 waves off, 2 no falling lip (the vertex shader's), 3 plain water colour.
uniform float uDebugMode;
// The unit vector towards the sun, and the sun's colour.
uniform vec3 uSunDirection;
uniform vec3 uSunColour;
// The unit vector towards the moon.
uniform vec3 uMoonDirection;
// The sky's colour overhead and at the horizon.
uniform vec3 uSkyOverhead;
uniform vec3 uSkyHorizon;
// The wind's strength: 0 none, 0.33 low, 0.66 medium, 1 high.
uniform float uWind;
// The wake of someone wading or swimming (wake.ts, shaders/shared/wake-shape.glsl): each of his last steps'
// place (x, z), the moment it was made by uTime and its strength (nought for a step not yet made); the way he
// was going at each, the pace its wake is drawn for and a number that makes it unlike the last; and where he is.
uniform vec4 uWakeSteps[WAKE_STEPS];
uniform vec4 uWakeWays[WAKE_STEPS];
uniform vec4 uWader;
// How strong the wake is drawn: 1, but for a debug slider.
uniform float uWakeShare;
// The 16 biggest things standing in the surf: x, z, radius. An empty place has a negative radius. They lie in four
// groups of four neighbours, and round each group a circle (x, z, radius) that holds all its foam.
uniform vec3 uSurfObstacles[16];
uniform vec3 uSurfObstacleGroups[4];
// The detail texture (detail-texture.ts): red and green the slope of a field of small waves, blue their height, alpha
// a net of lines.
uniform sampler2D uDetail;
uniform sampler2D uRipples;    // the ripples the wind raises (ripples-picture.ts)
// The map of how high the coral heads stand (reef-map.ts).
uniform sampler2D uReefMap;
uniform sampler2D uSeaFloor;      // the sea floor as the waves know it: (delay of swell 0, of swell 1, depth, unused)
// The shore in each direction from the centre, as a picture one dot high (shore-round-picture.ts): read in place
// of the shore's formula while WATER_SHORE_FROM_PICTURE is defined, which it is but for a debug switch.
uniform sampler2D uShoreRound;
// The ground's height as a picture (floor-height-picture.ts): read in place of the island's formula while
// WATER_FLOOR_FROM_PICTURE is defined, which it is wherever the picture could be drawn.
uniform sampler2D uFloorHeight;
// The ground's height with its steep places filled in (gentle-floor-picture.ts), over GENTLE_FLOOR_SPAN metres.
uniform sampler2D uGentleFloor;
// The two sky pictures being blended, and how far from A to B (clouds.ts); the colours of cloud in the sun and in
// shade.
uniform sampler2D uSkyPictureFrom;
uniform sampler2D uSkyPictureTo;
uniform float uSkyPictureBlend;
uniform vec3 uCloudInSun;
uniform vec3 uCloudInShade;
// The map of the clouds' shadows, and how much of the sun reaches the camera through the clouds.
uniform sampler2D uCloudShadeMap;
// What is under the sea, as a picture drawn before the frame (under-water-picture.ts): each thing as it is, with
// its depth under the sea in alpha (water-veil.glsl). uPictureDrawn is 1 while it is drawn; uDotOfPicture is one
// dot of the screen as a share of it; uPictureScale is how many shares of it a metre spans a metre from the eye.
uniform sampler2D uUnderWaterPicture;
uniform float uPictureDrawn;
uniform vec2 uDotOfPicture;
uniform vec2 uPictureScale;
// Levels the debug panel's sliders set, each as designed until one is moved (shared-uniforms.ts): how much of
// the raising is drawn, how much the ripples bend what is under them, the share of the fine ripples' slope that
// does, and how much they smear it.
uniform float uRaisingShare;
uniform float uBendingShare;
uniform float uFineRipplesBend;
uniform float uSmearingShare;
// How high the eye is above the level the raising takes the sea to lie at (under-water-picture.ts).
uniform float uEyeOverRaisingLevel;
uniform float uSunThroughCloud;

// (`centroid`, here and in the vertex shaders: on the edge of a triangle the card may work a value out at the dot's
// middle, outside the triangle, and some of these leap from row to row: they overshot, and left single dark dots along
// the edges of white water.)
// The point on the water and the normal of the sheet there (the waves', without the ripples).
centroid varying vec3 vWaterPosition;
centroid varying vec3 vWaterNormal;
// From the wave model (water.vert.glsl): x = how much foam is being made here (0..1), y = metres off the ocean beach,
// z = how high the swells lift the water, w = how high the wind's chop stands, in its own typical heights. The far sea has
// (0, 200, 0, 0).
centroid varying vec4 vWaveState;
// How much water lies behind the surface, level with it, in metres: the sea has no far side (100), but the front of
// a breaking wave does, and its lip is a sheet (breaker.vert.glsl).
centroid varying float vWaterBehind;
#ifdef WATER_STANDS_STEEP
// Where this water lies on the still sea (x, z): a wave's front is thrown far ahead of it, and carries its foam along.
centroid varying vec2 vWaterAtRest;
#endif
#ifdef WATER_STANDS_STEEP
// The big wave coming in on this water: how many metres from here to its crest; its height, in metres; how far it has
// turned white, 0 to 1; and how well its crest is followed, 0 to 1.
centroid varying vec4 vWaveAhead;
// A broken wave of each swell, run on as a bore: how white the wave is here, 0 to 1; how many metres behind its crest this
// point lies; how high it stands there, in metres; how many metres along the reef from here its crest is, square to it.
centroid varying vec4 vMainBore;
centroid varying vec4 vOtherBore;
#endif
#ifdef WATER_IS_BREAKER
// The heap of white water that a landed lip throws up: how far this point is part of it, 0 to 1; how far along the
// wave's cross-section it lies, in metres; and how high up its front, 0 at its foot to 1 at its top.
centroid varying vec3 vWhiteMass;
// How far a breaking wave has carried this water along with it, in metres.
centroid varying float vWaterCarried;
centroid varying vec4 vLip;
#endif
// The strip round a crest that the breaker's own mesh draws and the wave mesh leaves out (crest-place.glsl). In the wave
// mesh, where it does so dot by dot: how far inside it this point is, in metres. In the breaker's: how well there is a crest
// held to here (held-crest.glsl).
#if defined(WATER_IS_BREAKER) || defined(WATER_LEAVES_STRIP_BY_DOT)
centroid varying float vStrip;
#endif
#ifdef WATER_LEAVES_STRIP_BY_DOT
// (The two overlap by the first of these, in metres, so that no crack shows between them; and by the second far from
// the eye, where the sea's triangles are wide and cut the corners of a strip that bends: growing between so many metres.)
const vec2 STRIPS_OVERLAP = vec2(1.4, 6.0);
const vec2 OVERLAP_GROWS = vec2(25.0, 110.0);
#endif

// On a plain day (WATER_ON_A_PLAIN_DAY, water-materials.ts) the sun is up, there is some wind, and nobody leaves a wake:
// all that only the night, a calm or a wader shows is then left out of the shader.
#ifdef WATER_ON_A_PLAIN_DAY
#define NIGHT 0.0
#else
#define NIGHT uNight
#endif

#include "../shaders/shared/turns"
#include "../shaders/shared/noise"

#include "../world/island-shape/island"

#include "../shaders/shared/lagwave"
#include "wave-timing/timing"
#include "../sky/sky-gradient"
#include "../shaders/shared/sky-in-water"
#include "../shaders/shared/through-water"
#include "../shaders/shared/water-veil"
#include "../shaders/shared/depth-in-sea-picture"
#include "../shaders/shared/raised-through-surface"
uniform sampler2D uBillows;    // the billows of white water (billows-picture.ts)
#ifdef WATER_STANDS_STEEP
#include "billows"
#ifdef WATER_IS_BREAKER
#include "held-crest"
#endif
#endif
#ifdef WATER_KEEPS_FOAM
uniform sampler2D uFoam;    // the foam lying on the sea (foam-picture.ts)
#include "foam-picture-place"
#endif
#include "foam-in-this-light"
#include "white-water-light"
#include "../shaders/shared/wake-shape"

// The picture of what is under the sea, read at its own dots, whatever softer copies of itself it keeps. (A
// reading that takes its copy from how its place changes across the screen may not be made inside a branch,
// and these are: docs/DEVICE_NOTES.md.)
vec4 pictureAt(vec2 place) {
  #ifdef WATER_PICTURE_HAS_SOFTER_COPIES
  return texture2DLodEXT(uUnderWaterPicture, place, 0.0);
  #else
  return texture2D(uUnderWaterPicture, place);
  #endif
}

// ---- Numbers to retune ----

// Foam counts as piled up as it stands so many metres over the still sea.
const vec2 PILED_FROM = vec2(0.5, 1.4);
// The white horses' foam is drawn out along the wind: its pattern's repeats a metre, across the wind and along it.
const vec2 WIND_STREAKS_A_METRE = vec2(0.16, 0.07);
// Between these distances (m) they turn from the ripples' own crests, breaking, to white dashes that stand up.
const vec2 WHITECAPS_ARE_FAR = vec2(60.0, 160.0);
// A crest breaks where it stands so many typical heights over the sea, as the first of them do and in a high wind; what
// share the long and the middling ripples have in how it stands; how far behind it the foam it leaves is looked for, and
// how thick that is.
const vec2 WHITECAPS_BREAK_AT = vec2(5.2, 3.5);
// (In the wind that raises the first of them only the very highest crests break, so much higher, and by the second number,
// a wind's strength, all that should: they came at once, sheets of white as wide as in a fresh breeze.)
const vec2 WHITECAPS_FIRST_ARE_FEW = vec2(3.0, 0.70);
// (Towards water that has none a crest must stand so much higher, or the last patch of foam ended at a line, cut with a rule.)
const float WHITECAPS_GIVE_OUT = 9.0;
const float WHITECAPS_BY_LONG = 1.1;
const float WHITECAPS_BY_MEDIUM = 0.35;
// The chop has this share, for each of its own typical heights that it stands over the sea, and the crest has so much higher
// to stand for it.
const float WHITECAPS_BY_CHOP = 2.3;
const float CHOP_BREAKS_LATER = 1.9;
// A crest spills down its front, and what it leaves lies on its back: the white is so many typical heights the likelier for
// each unit of the chop's slope down the wind, and the foam left behind for each up it.
const float WHITECAPS_SPILL = 4.0;
const float WHITECAPS_LEFT_ON_BACKS = 5.0;
// (and the ripples on it only so much of theirs: they tear the crest's edge, and do not break by themselves)
const float RIPPLES_BREAK_ON_CHOP = 0.55;
const float WHITECAPS_TRAIL = 1.7;
const float WHITECAPS_LEAVE = 0.62;
// The breaking crest is a heap of froth, white all over along its top and torn down its front, by how far the water slopes down
// the wind there (from the first of WHITECAPS_TORN_ON_SLOPES to the second). It begins so many typical heights past breaking,
// higher down the front; its edge is ragged by the small net of foam and the finest, more so down the front, and there by the
// streaks along the wind; and it comes to its full white over so many more, slowly up the back, where a real one thins into the water, and
// sooner down the front. (White over front and top alike, a crest near the eye was a hill under snow; torn over its top as
// well, small crests lost the bright line that photographs have; torn by the streaks above all, the front was three white
// tongues with bare water between them, where a real one is one bank with a ragged foot; and as quick to its white up the
// back as down the front, it was cut from paper.)
const vec2 WHITECAPS_TORN_ON_SLOPES = vec2(0.03, 0.23);
const vec2 WHITECAPS_BEGIN = vec2(-0.3, 2.1);
const vec2 WHITECAPS_RAGGED = vec2(2.2, 1.6);
const float WHITECAPS_RAGGED_DOWN_FRONT = 2.2;
const float WHITECAPS_STREAKED_DOWN_FRONT = 2.0;
const vec2 WHITECAPS_COME_OVER = vec2(2.6, 1.7);
// Its lumps are the billows of white water, a picture laid so many times to a metre, which go down the wind with the crest at so
// many metres a second. They tear its edge by so many typical heights, tilt it by so much, and are so dark in their creases,
// which are as deep and as shallow as these. (Without them it was a smooth white sheet, however ragged its edge.)
const float WHITECAP_BILLOWS_A_METRE = 0.45;
const float WHITECAP_ROLLS = 1.2;
const float WHITECAP_BILLOWS_TEAR = 4.0;
const float WHITECAP_BILLOWS_TILT = 4.5;
const float WHITECAP_CREASES = 0.80;
const vec2 WHITECAP_CREASED = vec2(0.15, 0.75);
// Down its front the bank greys from its white top to its foot, where it is this share as light in its creases, over so many
// typical heights: so it stands, a heap with a side in shade. (A shade cast on the water before it was tried, and was a line of
// ink drawn round every patch.)
const float WHITECAP_FOOT_OVER = 4.5;
const float WHITECAP_FOOT = 0.10;
// The foam left behind comes on over so many typical heights before the crest breaks and after: far wider than the crest. (In
// the weather service's photographs of a force 5 to 7 sea it is a wide patch of fine net, with the blue in every mesh. And
// hardly before it: a crest that nearly broke left a scrap of net on water that had never been white.)
const vec2 WHITECAPS_LEFT_OVER = vec2(0.4, 1.6);
// That net shows where its pattern is above these, where it is thickest and where it is gone; begins so much below them and
// comes to its full white over so much; and hides at most so much of the water. (It thins by degrees: its threads faint
// before they are gone, and a film of bubbles left in its meshes. Cut from a pattern at one height and in one tone, it was
// wire netting near the eye and scraps of paper further off, as white as the crest that had left it.)
const vec2 WHITECAP_NET_CUT = vec2(0.56, 1.05);
const float WHITECAP_NET_BEGINS = 0.12;
const float WHITECAP_NET_COMES_OVER = 0.62;
const float WHITECAP_NET_HIDES = 0.92;
const float WHITECAP_FILM = 0.10;
// Its meshes are drawn out along the wind: this much of the pattern's length that way is taken up. (Round, they were lace, or
// the light on a pool's floor.)
const float WHITECAP_NET_DRAWN_OUT = 0.55;
// Where a dot of the screen is so many metres across the threads begin to be too fine for it, and are gone; from there it is
// a veil, by its broadest patterns alone: cut at these heights of them, and hiding at most so much.
const vec2 WHITECAP_THREADS_LOST = vec2(0.05, 0.20);
const vec2 WHITECAP_VEIL_CUT = vec2(0.42, 0.95);
const float WHITECAP_VEIL_COMES_OVER = 0.42;
const float WHITECAP_VEIL_HIDES = 0.42;
// (Where there is less of it than this none of its net shows, and none is worked out.)
const float LEAST_WIND_FOAM = 0.08;
// How far the lumps of its froth tilt it.
const float WHITECAP_LUMPS = 0.9;
// (the picture of ripples holds three typical heights to either side: ripples-picture.ts)
const float RIPPLES_TYPICAL_HEIGHT = 0.136;

// The lagoon's shore band reaches this far out into the lagoon, a little short of its mesh's last row
// (waterConfig.lagoonShoreBand.rows: change them together).
const float BAND_OUT_INTO_LAGOON = 13.0;
// The two lap by so much (m): their corners do not fall together, and in a wind slits stood open between them.
const float BAND_LAPS_LAGOON = 2.5;
// And there is none of it so near the inlet's middle (m), where there is no beach.
const float BAND_KEEPS_FROM_INLET = 28.0;
// (The sandbank in the lagoon is a round island SANDBANK_RADIUS across from its middle: island.glsl.)

// How much thinner a white horse's foam is in sheltered water than on the open sea.
const float SHELTERED_FOAM_THINNER = 0.45;
// (A wave a hand high leaves next to none: its nets of old foam lay on the lagoon like doilies.)
const float LAGOON_FOAM_THINNER = 0.85;
// And so many typical heights higher a crest must stand there before it breaks.
const float SHELTERED_BREAKS_LATER = 0.9;
// (and so much more in the lagoon, whose waves stand a hand high: few of them break, and those a little)
const float LAGOON_BREAKS_LATER = 1.5;
// The two families of white horses' crests: how far apart they are, and how fast they run (metres a second).
const float CRESTS_A_SPACING = 14.0;
const float CRESTS_A_SPEED = 4.0;
const float CRESTS_B_SPACING = 10.5;
const float CRESTS_B_SPEED = 3.5;

// (The colour of the water itself, and how it hides what is under it, are water-veil.glsl's.)
// Added where the ripples face the sun.
// Water full of bubbles where waves have just broken.
const vec3 AERATED_WATER = vec3(0.58, 0.82, 0.84);
// The water under a white horse's foam.
const vec3 UNDER_WHITECAP = vec3(0.34, 0.66, 0.74);
// Foam (its colour in the light of the hour is foam-in-this-light.glsl's): thin foam; foam turned away from the sun.
const vec3 THIN_FOAM = vec3(0.82, 0.93, 0.945);
// How much of what is under it thin foam hides, against thick foam's all.
const float THIN_FOAM_HIDES = 0.25;
const float THIN_FOAM_HIDES_ON_SAND = 0.12;
const vec3 SHADED_FOAM = vec3(0.76, 0.85, 0.90);
// The broad net of the foam's lace: so many of its tiles to a metre; and how far the small net gives way to it where
// its meshes stand open.
const float BROAD_LACE_A_METRE = 0.062;
const float LACE_BENDS_A_METRE = 0.027;
const float LACE_BENDS_BY = 0.22;
const float THREADS_THIN_TO = 0.62;
const float STRUNG_ACROSS = 0.75;
const float SMALL_LACE_GIVES_WAY = 0.85;
// Foam lying on the sea is this thin in the thinnest stretches of it, as a share of the thickest; but not what a wave has
// just left, which is thicker than this and white all through.
const float FOAM_THINS_TO = 0.80;
const float LYING_FOAM_AT_MOST = 0.53;
const vec2 FOAM_IS_FRESH = vec2(0.62, 0.85);
// How much of the white mass there must be before it counts as one, for its lace and for how thick its foam may be. (By any
// trace of it, the mass's thin tail closed the holes of the lace behind the crest, and there lay a flat grey film.)
const vec2 MASS_IS_WHOLE = vec2(0.40, 0.95);
// The net is seen as threads from this near and as a veil from this far (metres); and its threads grow soft with
// distance, this much as fast as the small lace does. (As a veil from nearer, the foam was pale blobs from above.)
const vec2 LACE_SEEN_FROM = vec2(60.0, 220.0);
const float LACE_SOFTENS = 0.3;
// The white mass hides all that is behind it from the second of these, 0 to 1, and nothing at the first.
const vec2 SOLID_WHITE = vec2(0.5, 0.9);
const float FOAMY_WATER_HIDES = 0.35;
// Fresh foam closes over the holes of its lace from this much of it, 0 to 1 (on the sand sheet; off it, from a little less).
const float FOAM_COVERS_FROM = 0.86;
// The waves' foam is worked out only where there is this much of it, 0 to 1: near the eye, and from far off, where thin foam
// is a veil. (Near, less than the first shows nowhere: no thread of the lace stands so high as its threshold.)
const vec2 LEAST_FOAM_SEEN = vec2(0.06, 0.003);
// The rocks that foam lies round stand no further off the beach than this, in metres.
const float ROCKS_STAND_WITHIN = 24.0;
// The broad net's threads run where its pattern is above the first of these, and are whole at the second.
const vec2 BROAD_LACE_THREADS = vec2(0.30, 0.95);
// On the sheet of water that runs up the sand - water shallower than the first of these depths, and not at all
// by the second - foam is lace until it is LACE_UNTIL thick (0 to 1), and by then its threads have spread over
// LACE_OPENS_BY of the lace pattern's range (laceThresholdOnSand); thicker, it closes up into a sheet.
const vec2 SHEET_ON_SAND_UNDER = vec2(0.2, 0.6);
// The scallops of the foam's edge towards the beach: how many of the pattern's cells to a metre, and how far off
// the beach the foam ends between two tongues (metres).
const float SCALLOPS_A_METRE = 0.6;
const float SCALLOPS_REACH = 1.3;
const float LACE_UNTIL = 0.72;
const float LACE_OPENS_BY = 0.5;
// How far the pattern of a sheet of foam lying flat tilts it, for its shading.
const float FLAT_FOAM_LUMPS = 0.3;
// A sheet of it is milky with the water it lies on: as white as the wave that left it, the two were one from above.
const vec3 FLAT_FOAM = vec3(0.93, 0.965, 0.97);
// The sun's sparkle on ripples too fine to draw: how rough those make the water in a calm and how much rougher
// in a high wind (the mean square of their slope: some two thirds of what is measured at sea, Cox and Munk's
// figures, since the ripples that are drawn carry the rest); how many dots of the picture a sparkle's cell is
// across; and how bright one is.
// No ripple is seen more nearly edge on than this (the cosine of its angle to the eye).
const float EDGE_ON = 0.03;
// A ripple's far side is seen no more nearly edge on than this share of how squarely the level sea is: less, and more of the
// sky lies in the water.
const float FAR_SIDES_EDGE_ON = 0.45;
// Nor a slope than this share of how squarely the eye meets level water there.
const float SLOPES_EDGE_ON = 0.5;
// Over deep water those limits go by degrees with how far a ripple is turned from the eye: lower by so much where it is turned
// away by this (the cosine of its angle), and its near side passes into its far side over so much, or over the last of these
// under a low sun, whose sky is so much brighter than the water that any edge shows. It is deep from here (metres) to here.
const float FAR_SIDES_GRADED = 0.6;
const float FAR_SIDES_GRADED_OVER = 0.2;
// Over clear shallows the limits go by the same turn, taken against how squarely level water is met, and further where a ripple
// is hardly turned away: so much lower where it is turned away as far as that goes, and so much higher where it is still
// turned to the eye. (There the edge between the sides stays sharp: "By degrees", below.)
const vec2 SHALLOWS_GRADED = vec2(0.6, 1.2);
const float SHALLOWS_GRADED_OVER = 0.45;
// And what shallow water mirrors is the sky's pale foot, by this share of how much higher up deep water looks: a deep blue
// laid over a turquoise floor was paint on it.
const float SHALLOWS_MIRROR_LOWER = 0.15;
const float NEAR_TO_FAR_SIDE = 0.08;
const float NEAR_TO_FAR_SIDE_LOW_SUN = 0.25;
// The sun is low below the first of these heights (the sine of its angle), and no longer low from the second.
const vec2 LOW_SUN = vec2(0.10, 0.45);
const vec2 MIRROR_GRADED_FROM_DEPTH = vec2(2.0, 5.0);
// What the eye sees of a far side mirrors the foot of the sky: up to this share of the eye's own height over it. (A true mirror
// turned further away would look down into the sea; turned back up to the sky, it had the blue of a third of the way up, and
// lay in evening water as grey-blue flakes with orange rims.)
const float FAR_SIDES_MIRROR_LOW = 0.15;
const float SPARKLE_IN_A_CALM = 0.004;
const float SPARKLE_BY_WIND = 0.009;
const float SPARKLE_DOTS_ACROSS = 2.4;
// Sparkles are drawn within the first of these distances of the eye (metres), and none beyond the second.
const vec2 SPARKLES_SEEN_WITHIN = vec2(90.0, 200.0);
const float SPARKLE_BRIGHT = 2.5;
// (at the first of these chances of one there is none to be seen, from the second on they are as bright as they come)
const vec2 SPARKLES_FAINT_WHERE_RARE = vec2(0.02, 0.40);
// (how far above the least height that shines a ripple's own must be to shine in full)
const float SPARKLE_FROM_FAINT_TO_FULL = 0.28;
// What the sun's glitter goes by further off: so much of the longest waves' slope and of the large ripples', in full
// from the second of these distances of the eye (m).
const vec2 GLITTER_GATHERS = vec2(0.3, 1.0);
const vec2 GLITTER_GATHERS_FROM = vec2(6.0, 26.0);
// The sun's whole image on glassy water: the power its mirrored direction's closeness to the sun is raised to
// (12000 is an image some two sun's widths across).
const float SUNS_IMAGE_SHARP = 12000.0;
// Nearer the eye than the first of these (metres) the sun and the moon are mirrored so, whole and small, in each ripple, and
// from the second on by glitter. (Its patches are a hand's breadth across: to an eye at the water's surface each was a white
// blot a tenth of the view wide, there on one frame and gone on the next.)
const vec2 GLITTER_BEYOND = vec2(0.45, 1.5);
// The sun's glitter is laid in patches of so many dots of the picture, but so many to a metre at least and at most. (A hand's
// breadth at every distance, near the eye each was a flat white flake.)
const float GLITTER_DOTS_ACROSS = 4.0;
const vec2 GLITTER_A_METRE = vec2(17.0, 136.0);
// The sun's path on the water: its broad sheen and the glitter in it, how bright and how narrow each is, under a high sun and
// under a low one, and what a low sun's path keeps of the sun's colours. It is so many times as narrow on calm water, and as
// wide as it gets from this wind on. (In photographs a low sun's path is a column of gold from the horizon to the eye; as faint
// and as white as a high sun's sheen it was a grey patch far off with a few white specks before it.)
const vec2 SUNS_SHEEN = vec2(0.06, 0.35);
const vec2 SUNS_SHEEN_NARROW = vec2(60.0, 40.0);
const vec2 SUNS_GLITTER = vec2(7.0, 12.0);
const vec2 SUNS_GLITTER_NARROW = vec2(340.0, 160.0);
const vec3 LOW_SUNS_PATH = vec3(1.0, 0.78, 0.50);
const float PATH_NARROWER_IN_CALM = 2.5;
const float PATH_WIDE_FROM_WIND = 0.4;
// It shows only below this wind: from it on the sun is all glitter.
const float GLASSY_BELOW_WIND = 0.4;
// The moon's light mirrored in the water.
const vec3 MOONLIGHT = vec3(0.55, 0.62, 0.80);
// How bright its faint sheen is, and its glitter.
const float MOON_SHEEN = 0.05;
const float MOON_GLITTER = 0.7;
// From under water (seenFromUnderWater).
// How much slower light goes in water than in air, which is what bends it at the surface; and the share of light
// that water mirrors when met square on (the rest is Fresnel's law, as Schlick wrote it).
const float WATER_INDEX = 1.33;
const float MIRRORED_SQUARE_ON = 0.02;
// How much brighter the sky is drawn through the window than from the beach: an eye in the dim of the water is
// opened wider.
const float WINDOW_BRIGHTER = 1.2;
// The sun through the window is no disc: the ripples smear it into a dazzle this wide (radians), this bright.
// (Narrower, each ripple that swept the eye's line across the sun drew it as a thin bright ring with a dark
// middle: wide enough, the ring closes into a white piece.)
const float SUNS_DAZZLE_ACROSS = 0.09;
const float SUNS_DAZZLE = 3.0;
// How steep the ripples are from below, in a calm and in the usual breeze, against how the top side draws them (a
// ripple bends the light that comes down through it far more than it tilts the light it mirrors); and how much
// brighter and darker they make the window, gathering the light and spreading it.
const vec2 RIPPLES_FROM_BELOW = vec2(1.0, 2.6);
// Every size of them is read so many halvings smoother there than the card would. (The window ends where a slope passes
// one bound: with the finest waves of each reading in it, every patch of sky had a torn hem with a bright thread along
// it, which was another on every frame. In photographs the patches are long and liquid.)
#ifdef WATER_SEEN_FROM_BELOW
const float RIPPLES_SMOOTHER = 1.7;
#else
const float RIPPLES_SMOOTHER = 0.0;
#endif
// Their finest reading is so many times as fine as the finest of the top side.
const float FINER_FROM_BELOW = 3.3;
const float FINEST_FROM_BELOW_A_SECOND = 0.014;
const float WINDOW_LENSED = 0.7;
// Outside the window the surface is a mirror, but never a clean one: its finest facets tip far enough, here and
// there, to show the low sky, as crisp glints. They are thick just outside the window's edge and die away
// outwards (over so much of seenFromUnderWater's getsOut), with a faint sheen under them at the edge itself.
// A facet glints where the fine pattern is above the first of GLINTS_FROM far from the window (or far from the
// sun, for the sun's own glints in the window), the second at it: the pattern is mostly near a half. GLINT_EDGE is
// how soft a glint's edge is, in the same measure.
const float SHEEN_AT_WINDOWS_EDGE = 0.1;
const float GLINTS_DIE_OVER = 0.35;
const vec2 GLINTS_FROM = vec2(0.66, 0.52);
const float GLINT_EDGE = 0.035;
// Far off, they go by the blotches so much and by the ripples' heights so much.
const vec2 FAR_GLINTS_BY = vec2(0.6, 0.5);
// The sun's glints in the window: how far from the sun they reach (radians, in air), and how bright they are.
const float SUN_GLINTS_OVER = 0.55;
const float SUN_GLINTS = 1.0;
// (they begin at these levels of the fine pattern, far from the sun and at it, as the mirror's do at GLINTS_FROM)
const vec2 SUN_GLINTS_FROM = vec2(0.68, 0.59);
// What the mirror shows: the floor under the water, pale sand or a dark coral head, as far off as this at most.
const vec3 FLOOR_IN_THE_MIRROR = vec3(0.80, 0.80, 0.76);
const vec3 HEAD_IN_THE_MIRROR = vec3(0.34, 0.40, 0.33);
const float MIRROR_REACHES = 45.0;
// Foam from below: a ceiling of bubbles with the daylight in it, pale where it is thin and a little greyer where
// it is thick enough to keep some of the light out.
const vec3 THIN_FOAM_FROM_BELOW = vec3(0.82, 0.95, 0.96);
const vec3 THICK_FOAM_FROM_BELOW = vec3(0.66, 0.82, 0.86);
// Debug switch 3.
const vec3 PLAIN_WATER = vec3(0.03, 0.25, 0.50);

// The picture of ripples is read at three sizes, so many times a metre.
const vec3 RIPPLES_A_METRE = vec3(0.0245, 0.079, 0.251);
// The shortest in the picture, at its smallest reading, is so long (m), and there are so many doublings from it to the
// longest. And so much of the sea's roughness is in ripples that are shorter still, and never drawn.
const float RIPPLES_FINEST = 0.055;
// How steep each of the three is. (The broadest are the waves of half a metre to a few metres that carry the ripples. At half
// this, a swell had fine ripples on it and nothing between: a texture laid on a smooth hill.)
const vec3 RIPPLES_STEEP = vec3(0.95, 1.05, 2.1);
// A fourth reading, for the longest waves of the wind and for its gusts.
const float LONG_RIPPLES_A_METRE = 0.004;
const vec2 LONG_RIPPLES_WAY = vec2(WIND_DIR.x * 0.982 + WIND_DIR.y * 0.187, -WIND_DIR.x * 0.187 + WIND_DIR.y * 0.982);
const float LONG_RIPPLES_STEEP = 0.34;
// Where the mesh itself has waves of that length, the chop, the reading keeps this share: within so many metres of the eye.
const float LONG_RIPPLES_UNDER_CHOP = 0.3;
const vec2 CHOP_IS_MESHES = vec2(120.0, 420.0);
// Far off they are drawn so many times steeper again, from the first of these distances and in full from the second.
const float LONG_RIPPLES_SHOW = 4.0;
const vec2 LONG_RIPPLES_SHOW_FROM = vec2(50.0, 220.0);
const float RIPPLES_OCTAVES = 7.0;
const float RIPPLES_READ_ALONG = 4.0;
const float NEVER_DRAWN = 0.2;
// Water whose normal points up by less than this may be the underside of a lip.
const float UNDERSIDE_HANGS_OVER = 0.3;

// Whether the eye sees the water here from below, inside a lip. (The back of a steep wave close by may face away from the
// eye too, by its normal, where its triangles do not. It is seen edge on: taken for an underside, it was a flat plate of
// bright water.)
bool isUndersideOfLip(vec3 surfaceNormal, vec3 towardsCamera) {
  return surfaceNormal.y < UNDERSIDE_HANGS_OVER && dot(surfaceNormal, towardsCamera) < 0.0;
}
// How a ripple shows in the water's own colour, by which way it leans: its near side, turned to the eye, is looked into along
// more water and is deeper and darker, its far side paler; and the side turned to the sun takes in more of its light. (By how
// high the water stood, crests light and troughs dark, a sea in wind was moss: blotches with no side to them.)
const float DEEPER_THROUGH_NEAR_SIDES = 0.55;
const float LIGHTER_TO_THE_SUN = 0.30;
const float RIPPLES_SHADE_AT_MOST = 0.35;
// Each wave in a reading runs its own way, and rises and falls by so many radians a second, as real waves of the length
// that shows most in it do (large, medium, small, and the longest). Each reading as a whole goes with the wind by so much
// of itself a second, a few centimetres, as the wind drags the top of the water along. (That drift was once all they had,
// and twenty-five times as fast: the whole sea slid one way, like a river.)
const vec4 RIPPLES_TURN = FULL_TURN * vec4(0.350, 0.716, 1.273, 0.159);
const vec4 RIPPLES_A_SECOND = vec4(0.002, 0.004, 0.008, 0.001);
// They do not all rise and fall together: it is so many radians further on here than there, in soft blotches far wider
// than the ripples. (By blotches of their own size, the ripples ran along the blotches' edges in dark squiggles.)
const float RIPPLES_OUT_OF_STEP = 4.0;
// The higher the water stands the steeper it is, and the lower the flatter: crests are narrow and troughs broad.
const float RIPPLES_CRESTS_SHARP = 3.0;
const float RIPPLES_TROUGHS_FLAT = 0.2;
// (The large go 15 degrees to one side of the wind. The shorter a sea's waves, the more of them run well to either side
// of it: the medium 60 to the other, the small 50 to the first.)
const vec2 LARGE_RIPPLES_WAY = vec2(WIND_DIR.x * 0.966 - WIND_DIR.y * 0.259, WIND_DIR.x * 0.259 + WIND_DIR.y * 0.966);
const vec2 MEDIUM_RIPPLES_WAY = vec2(WIND_DIR.x * 0.500 + WIND_DIR.y * 0.866, -WIND_DIR.x * 0.866 + WIND_DIR.y * 0.500);
const vec2 SMALL_RIPPLES_WAY = vec2(WIND_DIR.x * 0.643 - WIND_DIR.y * 0.766, WIND_DIR.x * 0.766 + WIND_DIR.y * 0.643);
// (To the nearest thousandth, so that after so many seconds each has run a whole number of rounds, and the clock may be
// wrapped there.)
const float RIPPLES_REPEAT = 1000.0;

// The lines that run up a wave's face: how many times the detail texture goes round the atoll for them (one line
// to some 20 cm of the wave's length), how far they tilt the face and how much they shade it. And they come in
// stretches: the least of them there is, between stretches, as a share of the most.
// (At a tilt of 1.6 and a shade of 0.55, the same along the whole wave, the face was a pleated curtain: dark
// bands a stride apart from end to end, where a real face is glass with a few fine lines drawn up it here and
// there. Ryan, 27 November 2026: "they look unnatural". A first easing; the face against footage is still to do.)
const float FACE_LINES_ROUND = 816.0 / FULL_TURN;
const float FACE_LINES_TILT = 0.8;
const float FACE_LINES_SHADE = 0.2;
const float FACE_LINES_BETWEEN = 0.15;
// A face is glassier than the sea round it: the wave draws its water up and stretches it smooth. Of the open sea's ripples
// this share is left where the water slopes by the second number (the tangent of its angle), and all of them where it slopes by
// the first. (Lowered by a fifth on a steep face, they covered it with short dark strokes, all of a size: combed fur.) And a
// face's own ripples show in it, lighter and darker, by the light that each bends towards the eye or away: so much for each
// unit of their slope.
const float SEA_RIPPLES_LEFT_ON_FACES = 0.40;
const vec2 RIPPLES_STRETCHED_FROM = vec2(0.0, 0.8);
const float FACE_RIPPLES_SHADE = 0.42;
// And it has ripples of its own. (Without them a face was a smooth sheet of coloured glass between a rippled sea before
// it and a rippled sea behind.) The picture of ripples read twice more, the second time finer and the other way about, laid
// out along the shore, its waves running up the face. How many metres of shore go to a radian; how high a ripple is, as a
// share of its length (a wave presses the ripples together up its face: as long one way as the other, they were scratches;
// and at less than a third, seen along the wave, soft streaks, as if the eye had moved); how far the broad and the fine lean
// over to one side; how many times to a metre up the face, broad and fine; how steep they are, and by how much more or less
// in patches; how much steeper than flat water the face must be for them to begin, and to be all there; and how little
// of them is left in a calm.
const float FACE_RIPPLES_ROUND = 300.0;
const float FACE_RIPPLES_LONG = 0.62;
const vec2 FACE_RIPPLES_LEAN = vec2(-0.10, 0.45);
const float FACE_RIPPLES_BROAD = 0.16;
const float FACE_RIPPLES_FINE = 0.95;
const vec2 FACE_RIPPLES_STEEP = vec2(0.8, 2.0);
const vec2 FACE_RIPPLES_PATCHY = vec2(0.5, 1.4);
const vec2 FACE_RIPPLES_FROM = vec2(0.02, 0.12);
// What is drawn on steep water alone (these ripples, the lines up a face, foam that runs down) comes in as it is so steep:
// 1 - the upward part of its normal.
const vec2 STEEP_ENOUGH = vec2(0.012, 0.04);
const float FACE_RIPPLES_IN_A_CALM = 0.45;
// How much brighter the water is on a slope turned full to the sun than on one edge on to it.
const float SUN_ON_SLOPES = 0.6;
// How much steeper the swell looks from afar than it stands: so many times as much again, coming in between these
// distances from the eye (metres).
const float SWELL_SHOWS = 2.4;
// The shaded lines of the far swell go as a dot of the screen comes to be between so many metres long.
const vec2 SWELL_LINES_TOO_THIN = vec2(3.0, 9.0);
const vec2 SWELL_SHOWS_FROM = vec2(50.0, 160.0);

// Foam on steep water: how many times the detail texture goes round the atoll for it (about three metres of the
// shore to one round of the texture); and for white water piled up, how far its lumps tilt it and how much
// darker the hollows between them are.
const float STEEP_FOAM_ROUND = 628.0 / FULL_TURN;
const float STEEP_FOAM_FALLS = 1.4;
const float PILED_LUMPS = 2.6;
const float PILED_HOLLOWS = 0.22;

// How much of the sky the surface mirrors is the law's, as an eye with no filter before it sees it
// (docs/research/seeing-through-water-from-a-low-eye.md has the law's tables and where these numbers are from).
// Flat water mirrors a fiftieth of the light that meets it square on and all of it edge on; between, within a
// half of a hundredth of the law for light that is not polarised, MIRRORED_SQUARE_ON and the rest of
// (1 - c) * exp(-MIRROR_FALLS_OFF * c), c being the cosine of the angle from square on.
const float MIRRORED_SQUARE_ON_FROM_ABOVE = 0.0204;
const float MIRROR_FALLS_OFF = 5.22;
// A sea in a breeze is rough with ripples too fine to draw, and far off with all its ripples: its far sides are
// turned from the eye and hidden behind its near ones, and it never mirrors as flat water looked along would.
// Measured by how steep its ripples are, squared and averaged: 0.003 in a calm, and as much more as the second
// number in a wind of 1 (which is taken for 6 m a second: Cox and Munk's measure of the open sea, 0.005 for
// every metre a second). Such a sea mirrors as flat water would that was looked at more squarely, by the third
// number's share of that measure (it fits the law's table for a rippled sea within three hundredths). So in the
// usual breeze the sea mirrors four tenths of the sky at most, where flat water would mirror nine.
// (Before the law was held to, the mirror was Schlick's rule eased by the wind, with two things laid on it: over
// bright shallows it was kept off the water until the eye looked far along it, and a gust's patch was given
// half as much again. Measured, it mirrored nothing of the sky nearer than fifteen degrees below the horizon,
// where the law has a fifth, and six tenths from seven degrees down, where the law has four: clear water
// ended at a band where the mirror began.)
const vec2 RIPPLES_SLOPES_SQUARED = vec2(0.003, 0.031);
const float ROUGH_LOOKS_SQUARER = 0.83;
// How far the ripples too fine to draw smear the clouds in the mirror, as a share of how rough they make it (radians).
const float CLOUDS_RUN_TOGETHER = 0.18;
// A gust's patch is rougher than the water round it and a slick smoother: by this much of the measure at the
// least, and so much more for the pattern of the gusts (1 for the two together is the wind's own).
const vec2 ROUGH_IN_GUSTS = vec2(0.3, 1.0);
// With no wind the broad ripples keep this share of the slope they have in the usual breeze.
const float NEVER_QUITE_STILL = 0.25;
// The small ripples ride the larger waves: a wave presses them together on its crest, where they stand steeper, and draws them
// out in its trough, where they lie nearly smooth. By so much for the middling, the large and the chop (for each of their own typical
// heights), and never less nor more than these shares of what they are on level water.
const vec3 RIPPLES_RIDE = vec3(0.30, 0.22, 0.30);
const vec2 RIPPLES_RIDE_WITHIN = vec2(0.35, 1.8);
// Ripples come in groups, a few strides across: where a soft blotch is between the first two of these the middling ones go from
// this share of their usual height to that, and the small ones the other way, so that no patch is bare. (All as high as each
// other, the middling ripples lay over the sea like combed hair.)
const vec2 GROUPS_FROM = vec2(0.32, 0.68);
const vec2 MIDDLING_IN_GROUPS = vec2(0.25, 1.75);
const vec2 SMALL_BETWEEN_GROUPS = vec2(1.45, 0.60);
// Between gusts the wind lets the water go smooth: where its pattern is above these, and by so much of the small ripples.
const vec2 LULLS_FROM = vec2(0.44, 0.56);
const float SMOOTH_IN_LULLS = 0.85;
// How much of the middling ripples (the second reading) wholly sheltered water keeps.
const float MIDDLING_RIPPLES_IN_SHELTER = 0.8;
// The lagoon, wherever its water is deep, has this share of the open sea's.
const float RIPPLES_IN_LAGOON = 0.7;
// The ripples' steepness, up to the usual breeze, goes as the wind's strength to this power.
const float RUFFLES_BY_WIND = 0.5;
// In a fresh wind it is the waves that grow, and those are the mesh's (chop.ts): the ripples on them grow by no more than this
// for each time the usual breeze. (By 3.6, a gale was the same flat sea with a coarse grain on it.)
const float RUFFLES_BY_FRESH_WIND = 0.12;
// The largest of them, two strides long and more, are chop too: they grow by so much for each time the usual breeze.
const float LARGE_RIPPLES_BY_FRESH_WIND = 0.6;
const float SMALL_RIPPLES_STEEPEST = 1.0;
// How much higher up the sky the smoothest water mirrors it from than a true mirror would (as a share of the way
// to straight up, before the square root that spreads the sky's colours): in a calm, and how much more from a
// light air on.
const vec2 MIRRORS_FROM_HIGHER = vec2(0.1, 0.3);
// Under a low sun it is so much less: the sea is the colour of the sky a little way up, darkened, warm towards the sun and
// cooler away from it. (Mirroring the blue from high up, the far sea was a violet band under an orange sky.)
const float LOW_SUN_MIRRORS_LOWER = 0.8;

// The big wave that comes in is mirrored in the water before it: its face dark, its white water in pale streaks. The
// mirrored ray meets its front, which stands so many of its heights ahead of its crest, clear and white, and so many
// heights up at most; above that it meets the sky.
const vec2 MIRRORED_FRONT_AHEAD = vec2(0.7, 1.3);
const vec2 MIRRORED_WAVE_TOP = vec2(0.8, 1.05);
// The ripples too fine to draw smear its top over this share of its height, and so much more for each metre before it.
const vec2 MIRRORED_WAVE_SMEARS = vec2(0.3, 0.06);
// It is mirrored whole within so many metres of its crest, and not at all beyond (there the next wave's water begins);
// and a wave this high in metres, and wholly at the second.
const vec2 MIRRORS_WAVE_WITHIN = vec2(13.0, 22.0);
const vec2 MIRRORS_WAVE_OF = vec2(0.3, 0.8);
// Its face is coloured as so many metres of water are, at its foot and at its crest; and its white is lit by so much.
const vec2 MIRRORED_FACE_DEPTH = vec2(9.0, 3.0);
const float MIRRORED_WHITE_LIT = 0.7;

// Piled white water, lit by the picture of its billows (billows.glsl), read three times: for its billows, for the
// froth on them, so many times as fine, and for the grain of the froth, finer still. How far they tilt it, and how much
// each of the three counts on the big wave (its mesh stands out by the billows as it is: lit by them in full as well, it
// was combed hair). It is lit softly, by the light that goes about in it: from this
// much where it is turned from the sun to so much more where it faces it. (white-water-light.glsl has its colours. It
// is seen through the cloud it throws up, and by itself at its foot and on the lowest bores: tilted and shaded more, it
// was marble.)
const float MASS_PUFFS_TILT = 0.26;
const float MASS_FROTH_FINER = 4.0;
const float MASS_BILLOWS_TILT = 0.22;
const float MASS_FROTH_TILT = 0.75;
const float MASS_GRAIN_FINER = 13.0;
const float MASS_GRAIN_TILT = 0.7;
const vec2 MASS_LIT = vec2(0.62, 0.30);
// The heap's lumps show more the higher up it, between these of the wave's heights. Its foot is the lighter, by so much, up
// to so high: it is splash there, with light all through it. (In its own shade, it was a smooth blue belt.) And its grain
// is in its light as well as its tilt: by tilt alone the lumps low on it were fish scales.
const vec2 HEAP_SHOWS_FROM = vec2(-0.25, 0.45);
const float HEAP_FOOT_LIGHT = 0.12;
const float HEAP_GRAIN_SHADES = 0.4;
const float HEAP_FOOT_LIGHT_TO = 0.4;
// Its front is white from where it is so much of a heap, and all white at the second; and its foot is broken up by so much.
const vec2 HEAP_WHITE_FROM = vec2(0.03, 0.30);
const float HEAP_FOOT_BROKEN = 0.7;
// And between its lumps the water comes so far up it, as a share of its height, over so much of its height by degrees. (Seen
// from the reef its foot is edge-on, and broken up by how white it is, that was within one dot: a line metres long, cut with a knife.)
const float HEAP_FOOT_GAPS = 0.18;
const float HEAP_FOOT_GAPS_SOFT = 0.06;
const vec2 HEAP_FOOT_LUMPS = vec2(0.25, 0.75);
// The white mass stands in the way of half the sky for the water at its foot: how much light it takes there, how soon that is
// over, in heights of the wave, and how far before the crest the foot lies.
const float FOOT_SHADE = 0.45;
const float FOOT_SHADE_ENDS = 1.6;
const float FOOT_LIES_AHEAD = 0.9;
// Run on in over the reef, that heap sinks to a bore, and a small wave is one from the start: the same white water, on a
// front that the meshes are too coarse for. It is shaped dot by dot, by how far each lies behind the crest. The lower
// it is the less there is of the great billows: a bore this high (metres) has froth and grain only, one this high all
// three. (So the breaker's mesh and the sea's draw one bore alike, whichever has it.)
const vec2 BORE_HAS_BILLOWS = vec2(0.35, 0.85);
const float BORE_GRAIN_TILT = 0.45;
// Its foot lies so many times its height ahead of its crest, but within these (metres); the billows bulge it out and in
// by so many metres, on a low one and on a high, and its froth by so many (a lump of froth is under a metre wide: bulged
// out by as much as a billow is, from above the edge was a row of teeth); and it is heaped as far behind the crest as
// between these, or so many times as far, on a low one and on one a metre high; from there the foam lies on the water.
const float BORE_FOOT = 2.1;
const vec2 BORE_FOOT_WITHIN = vec2(0.6, 1.9);
const vec2 BORE_BULGES = vec2(0.4, 1.1);
const vec2 BORE_FROTH_BULGES = vec2(0.4, 0.3);
const vec2 BORE_HEAPED_TO = vec2(0.2, 1.8);
const vec2 BORE_HEAPED_BY = vec2(0.8, 2.0);
// It is white nowhere further ahead of its crest than the first of these, nor further behind it than the second (m): its foot
// (BORE_FOOT_WITHIN) or its heap (BORE_HEAPED_TO by BORE_HEAPED_BY), with the most that its lumps (half of BORE_BULGES and of
// BORE_FROTH_BULGES) and its unevenness (half of BORE_UNEVEN before, 1 behind) can add.
const vec2 BORE_REACHES = vec2(-3.6, 5.4);
// (a small wave leaves little white behind its crest: so much of that)
const float SMALL_BORE_THINNER = 0.35;
// (and what makes a big one thick here and thin there is metres: a small one was a slug, two metres of white on a wave a
// hand high)
const float SMALL_BORE_NARROWER = 0.35;
// (and its white reaches so much less far down its front: from above, a wave of the wind's was a bar two metres wide)
const float SMALL_BORE_FOOT_NEARER = 0.7;
// (and is no thicker than this, so that it shows the water and the sand through it: solid, it was flakes of white paint with no
// wave under them)
const float SMALL_BORE_IS_THIN = 0.88;
// (and it whitens along its crest by degrees, in flecks before it is whole, from a thread: turned white as quickly as a
// big one, it ended in a block)
const float SMALL_BORE_WHITE_AT = 0.85;
const float SMALL_BORE_STARTS_NARROW = 0.08;
// It is white where the wave model says the wave is so much so, a line this much as wide as it will be, and is at its
// full width where the wave is as white as the last of these; it is left to the shore's own rules this near the beach
// (metres). (White at its full width from the first, a bore ended along its crest as bluntly as a sausage.)
const vec2 BORE_WHITE_FROM = vec2(0.20, 0.42);
const vec2 BORE_SPREADS = vec2(0.30, 0.95);
const float BORE_STARTS_NARROW = 0.28;
const vec2 BORE_ENDS_OFF_BEACH = vec2(-2.6, -1.0);
// Within so many metres of the beach a bore is a wave on the shore (all of one at the first): one lower than the second of
// SHORE_WAVE_TORN (metres) is torn, showing the water through it wherever its froth lies lower than this at the crest and
// at its foot and tail, and by so much more of it as the last of the white goes. (Told by its large lumps, which are a
// metre across, the gaps were bare blue windows in its front.)
const vec2 ON_THE_SHORE = vec2(16.0, 40.0);
// Within so many metres of the beach (and so much less or more from place to place) a bore's lumps are laid by how far off
// the beach they are, and run in at so many metres a second, a little slower than the wave, which leaves its foam behind.
const float SHORE_LUMPS_WITHIN = 26.0;
const float SHORE_LUMPS_STRAY = 5.0;
const float SHORE_LUMPS_RUN_IN = 1.9;
// (a shore wave's heap, though, by its crest, for as long as it stands more than up to this, a patch at a time)
const float HEAP_LAID_BY_CREST = 0.8;
const float SHORE_LIES_AT = 168.0;   // (about how far the ocean's beaches are from the atoll's centre)
const vec2 SHORE_WAVE_TORN = vec2(0.35, 0.80);
// (Out on the reef only one lower than the second of these: there it is what is left of a big wave, and full of air. Torn as a
// shore wave of its height is, its front was a pane of glass with holes in it.)
const vec2 REEF_WAVE_TORN = vec2(0.12, 0.42);
const vec2 SHORE_WAVE_GAPS = vec2(0.50, 0.72);
// (behind its crest its heap opens between these, in metres, by so much more)
const vec2 SHORE_HEAP_OPENS = vec2(0.0, 2.0);
const float SHORE_HEAP_OPENS_BY = 0.25;
// (and is so much more in its own shade there)
const float SHORE_HEAP_HOLLOWS = 1.2;
const float SHORE_WHITE_BEGINS_TORN = 1.3;
// (a larger one is torn as well until it has turned white by so much)
const vec2 BORE_IS_WHOLE = vec2(0.45, 0.90);
const float SHORE_WAVE_GAPS_AT_LAST = 0.22;
// (and small ones out on the reef, by so much more: they are seen from further off)
const float REEF_SMALL_BORE_GAPS = 0.10;
// (it runs out of water between so many metres off the beach)
const vec2 SHORE_RUNS_OUT = vec2(-0.5, 2.5);
// And its foot keeps so much of the bulges a big wave's has, which are as large as it is.
const float SHORE_WAVE_BULGES = 0.4;
// Its grain is coarser for its size than a big wave's: it is tilted by so much more and its hollows are so much darker.
const float SHORE_WAVE_GRAIN = 0.35;
// Its front begins within so many metres of its crest, which stands so much of its height over the still sea.
const float SHORE_CREST_ROUND = 0.25;
const float SHORE_CREST_STANDS = 0.95;
const float SHORE_WAVE_HOLLOWS = 0.7;
// And it gives back so much less of the sun's light, for it is half clear water. (Lit as a big wave is, it was white
// all through: in a photograph of one its white runs from two thirds of the lightest up, and little of it is lightest.)
const float SHORE_WAVE_DIMMER = 0.10;
// But the foot of its heap is the lighter by so much, up to so high: a wave as high as a knee has no shade of its own to stand
// in, and its front was a slate-blue slab.
const float SHORE_HEAP_FOOT_LIT = 0.30;
const float SHORE_HEAP_FOOT_TO = 0.7;
// It is thick here and thin some metres on: by so much, in stretches so many to the full turn.
const float BORE_UNEVEN = 1.7;
const float BORE_UNEVEN_ROUND = 330.0 / FULL_TURN;
// Its front leans the light by so much; the billows tilt it more than they do the big wave, and it is darker by so much
// deep between them.
const float BORE_FRONT_TILT = 0.42;
const float BORE_TILT = 1.25;
const float BORE_HOLLOWS = 0.24;
// White water no thicker than the first of these (metres) is a falling sheet that the sun shines through: it is lit
// from behind as well, in this colour, and fully so at the second.
const vec2 SHEET_THICKNESS = vec2(0.6, 0.2);
const vec3 SHEET_LIT_THROUGH = vec3(0.88, 1.02, 1.01);
// The falling lip is clear water where it bends over the crest, and from just under the bend a sheet of white water,
// drawn out in strands and knotted in lumps, with dark gashes between them. (White veils on clear water, as it was once, are the other way about:
// they were strokes of a brush.) Its lumps are the billows', read twice, larger and finer: so many times round the atoll,
// so many times for each metre down the lip, and leaning by so much, or they fall in rows. A gash is where the picture's
// creases are as deep as this.
const vec2 LIP_LUMPS_ROUND = vec2(390.0, 1130.0) / FULL_TURN;
const vec2 LIP_LUMPS_DOWN = vec2(0.17, 0.55);
const vec2 LIP_LUMPS_LEAN = vec2(0.06, -0.10);
const vec2 LIP_GASHES = vec2(0.22, 0.56);
const float LIP_LUMPS_TILT = 0.9;
// And long strands run down the whole of the fall, as water that is drawn out has: so many times round the atoll, so many
// for each metre down, leaning a little. By this share the sheet is strands and not lumps (all lumps, it was plaster), and
// this is how much they show in its light.
const float LIP_STRANDS_ROUND = 2300.0 / FULL_TURN;
const float LIP_STRANDS_DOWN = 0.10;
const float LIP_STRANDS_LEAN = 0.05;
const float LIP_IS_STRANDS = 0.6;
const float LIP_STRANDS_LIT = 1.4;
// The white begins this much of the way out along the lip, and is whole by there: thread by thread, each from its own
// height, and by so much sooner in some places than in others.
const vec2 LIP_TOP = vec2(-0.12, 0.62);
const float LIP_TOP_THREADS = 0.6;
const float LIP_TOP_PATCHY = 0.8;
// (On the shore less by either: on a sheet half a metre long, threads that each began at a height of their own were a fringe
// of fur, and patches a row of blots.)
const float SHORE_LIP_TOP_THREADS = 0.20;
const float SHORE_LIP_TOP_PATCHY = 0.25;
// (Threads long enough to run over the bend in one piece: the fine ones are foreshortened there to grains of rice. Two
// sets that do not keep step, so many times round the atoll and so many for each metre down: one alone was a comb.)
const vec2 LIP_LONG_ROUND = vec2(11900.0, 19300.0) / FULL_TURN;
const vec2 LIP_LONG_DOWN = vec2(0.16, 0.27);
const vec2 LIP_WHITENS = vec2(0.35, 0.80);
// The lip of a small wave on the shore is a sheet of clear water, with this share of that white, and all of it only at its edge.
// (White all down, in water so clear, its threads were a comb.)
const float SHORE_LIP_IS_GLASS = 0.85;
// (And its patterns change so many times sooner on the way down it, for it falls less than half a metre: at the reef's measure
// none of them changed at all, and it was a row of even bars.)
const float SHORE_LIP_CHANGES_SOONER = 8.0;
// (in tatters: by so much sooner and later with its lumps, and with the fine threads that are drawn out down it. By the
// lumps alone the first of the white was a ring.)
const vec2 LIP_TATTERS = vec2(0.6, 0.9);
// On the bend are the grooves it is drawn into, fine. They do not run straight down: they lean a little, and are drawn
// out unevenly, or they were a fence.
const vec2 LIP_THREADS_ROUND = vec2(14700.0, 5230.0) / FULL_TURN;
const vec2 LIP_THREADS_DOWN = vec2(1.9, 0.8);
const vec2 LIP_THREADS_LEAN = vec2(0.45, -0.16);
const float LIP_THREADS_UNEVEN = 1.1;
const float LIP_THREADS_UNEVEN_ROUND = 1050.0 / FULL_TURN;
// Its white, in the light and in the shade of its own lumps.
const vec3 LIP_WHITE = vec3(0.95, 0.985, 0.985);
const vec3 LIP_SHADED = vec3(0.66, 0.80, 0.83);
// The clear water is this colour in the sun, and so much of what is behind it shows.
const vec3 LIP_CLEAR_WATER = vec3(0.44, 0.60, 0.65);
const float LIP_CLEAR = 0.40;
// Its edge is torn as it falls: up to so much of the way back from its tip.
const float LIP_TORN = 0.16;
// Its finest threads are in light and in shade by so much: without them the sheet was a flat colour with dabs on it.
const float LIP_FINE_LIT = 1.8;
// Where it is white it is so nearly as thick as white water, and lets that much less of the sea's green through.
const float LIP_SHEET_PALE = 0.8;
// How steeply the grooves tilt the water where it bends over.
const float LIP_GROOVES = 1.1;
// The hollow under it is in its shade: so much darker.
const float UNDER_LIP_DARK = 0.28;
// Its edge is one bright, ragged line, about so many metres deep, that runs up into the sheet.
const float LIP_EDGE_DEEP = 0.35;
// (and no more than the outer part of a lip that has only begun to fall: all of it, it was white tape)
const vec2 LIP_EDGE_FROM = vec2(0.60, 0.92);
// (It comes as the lip grows so long, in wave heights: until then the lip's edge is the loose froth of surf-cloud.vert.glsl.)
const vec2 LIP_EDGE_COMES = vec2(0.60, 1.05);

// Light bends as it enters water: the sine of its angle to the surface's normal shrinks by this (1 / 1.33).
const float INTO_WATER = 0.75;
// How far water's colour goes by its depth averaged round about, and not its own (below).
const float DEPTH_SPREADS = 0.8;
// The surface reads what is behind it from the picture of what is under the sea (under-water-picture.ts), which
// holds each thing where it seems to be through a flat sea (raised-through-surface.glsl). The ripples bend the
// eye's line a little more: a ray that goes into water through a slope is turned by a quarter of the slope, so
// it lands that share of the thing's depth to one side; this is that share, and the depth it is taken over at
// most (m). (At 0.3 a stone's width changed by a third from one moment to the next: if what is under the water
// still wobbles too much on the phone, this is the number.)
// It is the broad ripples that bend it, and the fine ones only by a share of their slope
// (uFineRipplesBend, whose level shared-uniforms.ts gives): bent by all of them, everything under shallow water
// shivered, which was a third of all that moved on the screen there and tiring to look into; the slow sway is
// the others'. (The surface's own streaks of sky and its glints still go by every ripple.)
const float BENDS = 0.14;
// (And by this share of the broad ones': they are as short as a stride and run as fast as real ones do, and bent by all of
// their slope, the dark things on a lagoon's floor changed shape ten times a second.)
const float BROAD_RIPPLES_BEND = 0.3;
// What the fine ripples do in place of bending: each is a small lens that throws what is under it a little
// way off, now to this side and now to that, many times a second, and the eye takes the sum for softness.
// Real water moves the image of its floor by a share of the ripple's slope times the water's depth that is a
// quarter looking straight down and close on twice the depth looking along the sea
// (docs/research/seeing-through-water-from-a-low-eye.md): so from a low eye the far floor, which is drawn
// squeezed up under the surface, is smeared out of all detail, where drawn sharp it crawled as the eye moved.
// This is the slope the smear is worked out for, in the island's usual breeze: a light breeze's ripples slope
// about a tenth, one way and the other.
const float SMEARED_BY_FINE_RIPPLES = 0.08;
// (And a liberty: real ripples smear the floor by the feet a little too. Ours is left sharp where the eye looks
// down on it more steeply than the second of these, the sine of the angle below level, and smeared in full
// where it looks down less steeply than the first: the sand's ripples and the net of light at a wader's feet
// are the best of the water's look, and it is the far floor that crawled.)
const vec2 SMEARED_LOOKING_DOWN = vec2(0.22, 0.6);
const float MOST_SMEARED_OVER = 8.0;
// The picture's smaller copies are its softer ones, and a smear is read from the copy whose dots are this share
// of the smear across, at four spots this share of the smear out from the middle, set askew to the copy's own
// rows. (One reading of the copy as coarse as the whole smear showed that copy's dots: blocks of one colour,
// that jumped from dot to dot as the eye moved. Four of a finer copy, half a dot apart, run into one another.)
const float SMEAR_COPYS_DOT = 0.75;
const vec2 SMEAR_READ_OUT_AT = vec2(0.36, 0.12);
const float BENDS_NO_DEEPER_THAN = 5.0;
// (Wherever the surface is drawn, it is drawn whole, over the picture: only the picture holds what is seen
// through water. The frame's own drawing, straight behind the surface, was let show through the shallowest
// water at first, being sharper: but it is drawn by straight lines, and looking along a shore a straight line
// through even a film of water runs on over the falling floor to something else. A dark line lay along the
// beach's edge, with whatever stood off the shore showing in it a second time, where it truly stands.)
// Water so many metres deep hides all that is under it, to the last shade a screen has (hiddenByWater, water-veil.glsl).
const float NOTHING_SHOWS_FROM = 25.0;
// The picture is half as fine as the screen, and along the outline of a thing that stands out of the sea its
// dots are part that thing and part the sea floor beyond: their depth reads as next to nothing, and their colour
// is the thing's, smeared a dot or two over the water. So where the picture says the thing behind lies in less
// than the first of these depths of water, and the water at this spot is deeper than the second (m), the
// picture is looked at this many dots of the screen to each side, and the deepest of what is found is taken.
const vec2 OUTLINE_SUSPECTED = vec2(0.12, 0.25);
// Water this deep (m) read behind a spot whose floor is land out of the picture means the picture holds
// nothing there: no sheet on a beach is so thick.
const float DEEP_OVER_LAND = 0.5;
const float OUTLINE_LOOKED_PAST = 4.0;
// The picture is drawn for a flat sea at its still level. Where a wave has run up a beach the surface lies on
// sand that stands above that level, and where it has drawn back, on sand below it: that sand is in the picture
// lower or higher than it is, by its height from the still sea (raised-through-surface.glsl), and the surface
// reads it from there. Only where the water is a sheet on the sand, thinner than the first of these (m), and
// not at all where it is deeper than the second: read so under a swell, the whole floor would heave with it.
const vec2 A_SHEET_ON_THE_SAND = vec2(0.15, 0.6);
// How much steeper the small ripples are between the two arms of a wader's wake (wake-shape.glsl).
const float WAKE_CRINKLES = 0.9;
// But from a low eye that reading is shifted a long way: where the swell has drawn half a metre back from the
// reef's ridge, by four metres along the water from a wader's eye, and ten from a swimmer's. Let go over the
// half metre of depth above, on a floor that falls away, the reading stood still or ran backwards as the dot
// went forwards: the floor was drawn out into streaks along the water's edge, and beyond them the ridge was
// drawn a second time, as a strip afloat on the deep. So:
// The shift is let go by how thick the water is over the gentle floor (gentle-floor-picture.ts: the ground
// with its steep places filled in, over which the water's thickness never changes faster than
// GENTLE_FLOOR_FALLS), over as many metres of that as keep the reading moving forwards at half the dot's own
// pace or better: SHEET_LET_GO_BY_SHIFT times the shift (in metres along the water) times how fast that
// thickness can change (the gentle floor's fall, and the surface's own slope).
// But over no more than SHEET_LET_GO_OVER_AT_MOST metres of it, or a floor that lies a metre and more down
// everywhere, far from any sheet, would heave with the swell (the reef flat does, and the lagoon's shelf). And
// so the shift itself is no more than can be let go over that: SHEET_SHIFTED_AT_MOST metres along the water.
// (That holds the far sheets back from a low eye: wet rock under a sheet ten metres from a wader is read a
// metre or two from where it lies. It is little on the screen, so far off, and it does not tear.)
const float SHEET_LET_GO_BY_SHIFT = 3.0;
const float SHEET_LET_GO_OVER_AT_MOST = 1.0;
const float SHEET_SHIFTED_AT_MOST = SHEET_LET_GO_OVER_AT_MOST / (SHEET_LET_GO_BY_SHIFT * GENTLE_FLOOR_FALLS);
// Near the foot of the screen that reading would lie below the picture. It goes at most this share of the way there, which draws
// the sand out a little. (Past the edge the picture is turned back, and the sand was a row of chevrons; at twice this share
// and more, it was drawn out into upright strokes.)
const float READS_TOWARDS_EDGE = 0.25;
// Where the swell breaks the water is churned up and never quite clear: it is this much cloudier than clear
// water (water-veil.glsl's hiddenByWater).
const float CHURNED_CLOUDIER = 0.8;
// And a fresh wind beats air into all of it, and breaks up what is seen through it: so much cloudier, and what is under it so
// much more smeared, for each time the usual breeze. (In a gale the reef lay as clear as in a calm, under waves of glass.)
const float CLOUDIER_IN_FRESH_WIND = 0.9;
const float SMEARED_IN_FRESH_WIND = 0.8;
// How much of a thing under more than a little water goes to grey (water-veil.glsl's seenDownThroughWater): on
// the ocean's side, and in the lagoon's glassy water.
const vec2 GREYS_UNDER_WATER = vec2(0.5, 0.28);
// The floor is never far under a ray that runs along through shallow water, and lights it from below: such a ray
// counts as going down at least this steeply, or a wave over the reef would be as dark as the open sea.
const float LEAST_WAY_DOWN = 0.33;
// A wave's face, from so steep to so steep (0 level, 1 upright), shows the inside of the wave: so much of the floor's
// light gets into it; and what hangs in it, sand and the bubbles of the waves before, sends back a little light of every
// colour, so that it is dark water and not blue glass. (Its hue is the crest's all the way down: in four photographs it keeps
// it or turns a little greener towards the foot, by 2 to 16 degrees of OKLCH hue. Ours turned 22 bluer in the middle, and
// that was a slate band across every face.)
const vec2 FACE_STANDS_FROM = vec2(0.06, 0.40);
const float FACE_LIT_OFF_FLOOR = 0.24;
const vec3 SCATTERED_IN_FACE = vec3(0.012, 0.038, -0.008);
// The light that comes through a wave from behind it, and how much of each colour a metre of the wave takes from it. (It has
// come a longer way through the water than straight across: more of its red is gone. Photographs of waves lit from behind:
// crest OKLCH lightness 0.60 to 0.67, chroma 0.07 to 0.10, hue 156 to 191; the body below it lightness 0.41 to 0.46. Bluer than
// that, it looked dyed.)
const vec3 LIGHT_BEHIND_WAVE = vec3(0.25, 0.50, 0.41);
const vec3 TAKEN_THROUGH_WAVE = vec3(1.3, 0.26, 0.32);
// A wave on the shore is a foot or two of clear water over pale sand, which lights it from below and shows through it: more of
// the floor's light gets into its face, less hangs in it, the light behind it is paler, it hides less of what is behind, and its
// ripples stand lower, by these shares. (Coloured as the reef's faces are, it was a band of emerald ruled along a pale sea, the
// more so the harder it blew: Ryan, 25 December 2026.)
const float SHORE_FACE_LIT_OFF_FLOOR = 0.75;
const float SHORE_FACE_SCATTERS = 0.4;
const vec3 LIGHT_BEHIND_SHORE_WAVE = vec3(0.32, 0.52, 0.44);
const float FACE_HIDES = 0.95;
const float SHORE_FACE_HIDES = 0.6;
const float SHORE_FACE_RIPPLES = 0.25;
// And its face is this much darker than the water before it, or it would have no form.
const float SHORE_FACE_SHADE = 0.16;
// How bright that light is with the sun behind the eye, and looking straight towards the sun.
const float LIGHT_THROUGH_DIM = 0.75;
const float LIGHT_THROUGH_PATCHY = 1.1;
const float LIGHT_THROUGH_GLOW = 1.06;
// Light comes through a wave's water freely up to the first of these thicknesses (metres), and not at all through
// the second: through more than that the wave is a wall, as deep in colour as the sea behind it. (Only its lip and the
// water just under its crest are thin enough. Let through three metres, it lit the whole of a face, as if dyed.)
const vec2 LIGHT_COMES_THROUGH = vec2(0.4, 2.2);
// And only to an eye whose way on through the water goes down less steeply than this (0 level, 1 straight down): wholly up to
// the first. (The rounded top of a crest is among them. Without it the thinnest of the wave was its darkest.)
const vec2 LIGHT_SEEN_DOWN_TO = vec2(0.30, 0.74);

const float BORE_EDGES_MOVE = 1.2;
const float NEARER_CREST_COUNTS = 0.001;

// ---- Functions ----

// A screen's numbers as light and back, near enough and cheaply: light that is added to light is added as light. (Added in the
// screen's numbers, a fifth of the sky over dark water was hardly there.)
vec3 lightOf(vec3 onScreen) { return onScreen * onScreen; }
vec3 lightAsOnScreen(vec3 light) { return sqrt(max(light, 0.0)); }

// Where in the sky's pictures a way up into the sky lies (sky.frag.glsl), to a quarter of a dot, by a few terms of the two
// arcs: every dot of the sea asks, and the card's own atan and asin were a hundredth of a frame.
vec2 onSkyPicture(vec3 way) {
  vec2 level = abs(way.xz);
  float slant = min(level.x, level.y) / max(max(level.x, level.y), 1e-4);
  float squared = slant * slant;
  float turned = slant * (0.159155 + squared * (-0.0521 + squared * (0.02536 - 0.0074 * squared)));
  turned = level.y > level.x ? 0.25 - turned : turned;
  turned = way.x < 0.0 ? 0.5 - turned : turned;
  float fromStraightUp = 2.0 * sqrt(max(1.0 - way.y, 0.0))
    * (1.0 + way.y * (-0.13504 + way.y * (0.04728 - 0.01192 * way.y)));
  return vec2(0.5 + (way.z < 0.0 ? -turned : turned), sqrt(2.25 - fromStraightUp) - 0.5);
}

// The ripples as they are at a moment, from a reading of their picture (ripples-picture.ts), `turned` radians on: (the
// slope, along the way of the reading and to its left; how high the water stands).
vec3 ripplesAt(vec4 heldTwice, float turned) {
  vec4 waves = heldTwice - 0.5;
  vec2 slope = cos(turned) * waves.rg + sin(turned) * waves.ba;
  float stands = cos(turned) * waves.b - sin(turned) * waves.r;
  return vec3(slope * max(1.0 + RIPPLES_CRESTS_SHARP * stands, RIPPLES_TROUGHS_FLAT), stands);
}

#ifdef WATER_STANDS_STEEP
// How far ahead of its crest a bore's foot lies, and how far behind it is heaped, in metres. (It starts as a line along the
// crest and spreads from there, down the front and back.)
float ofShore(float metresOffBeach) {
  return 1.0 - smoothstep(ON_THE_SHORE.x, ON_THE_SHORE.y, metresOffBeach);
}
// (0 for a bore as low as a small wave's on the shore, 1 for one as high as the reef's)
float boreIsLarge(vec4 bore) { return smoothstep(SHORE_WAVE_TORN.x, SHORE_WAVE_TORN.y, bore.z); }
// (0 for one so low that its white is torn, 1 for one whose white is whole)
float boreHoldsTogether(vec4 bore, float metresOffBeach) {
  return mix(smoothstep(REEF_WAVE_TORN.x, REEF_WAVE_TORN.y, bore.z), boreIsLarge(bore), ofShore(metresOffBeach));
}
// How far a bore's crest has turned white, 0 to 1.
float boreHasWhitened(vec4 bore, float by) {
  float whole = mix(SMALL_BORE_WHITE_AT, BORE_WHITE_FROM.y, boreIsLarge(bore));
  return smoothstep(BORE_WHITE_FROM.x, whole, bore.x + by);
}
float boreHasSpread(vec4 bore) {
  return mix(mix(SMALL_BORE_STARTS_NARROW, BORE_STARTS_NARROW, boreIsLarge(bore)), 1.0, smoothstep(BORE_SPREADS.x, BORE_SPREADS.y, bore.x));
}
float boreFootAhead(vec4 bore) {
  return clamp(BORE_FOOT * bore.z, BORE_FOOT_WITHIN.x, BORE_FOOT_WITHIN.y) * boreHasSpread(bore)
    * mix(SMALL_BORE_FOOT_NEARER, 1.0, boreIsLarge(bore));
}
float boreHeapedBehind(vec4 bore) {
  float whole = mix(BORE_HEAPED_BY.x, BORE_HEAPED_BY.y, smoothstep(0.3, 1.0, bore.z))
    * mix(SMALL_BORE_THINNER, 1.0, boreIsLarge(bore));
  return whole * max(boreHasSpread(bore), 0.15);
}
// How white a bore is at this point, 0 to 1. bulge, thick: how far the lumps in its edges move them, in metres, and how
// thick it is here for a bore of its size. (As it spreads, so do the lumps in its edges.)
float whiteOfBore(vec4 bore, float bulge, float thick) {
  float spread = boreHasSpread(bore);
  float bulged = bulge * spread;
  float uneven = thick * spread;
  return boreHasWhitened(bore, 0.4 * bulged + 0.6 * uneven)
    * smoothstep(0.16, 0.34, bore.x)
    * smoothstep(-0.05, 0.10, bore.y + boreFootAhead(bore) + bulged + BORE_UNEVEN * uneven)
    * (1.0 - smoothstep(BORE_HEAPED_TO.x, BORE_HEAPED_TO.y, (bore.y - bulged - 2.0 * uneven) / boreHeapedBehind(bore)));
}
// How thick a bore is here for one of its size, -0.5 to 0.5. direction: of its crest's nearest place, from the centre.
float thicknessOfBore(vec4 bore, float direction) {
  return (noise(vec2(direction * BORE_UNEVEN_ROUND, 0.31 * bore.y + 7.3)) - 0.5)
    * mix(SMALL_BORE_NARROWER, 1.0, boreIsLarge(bore));
}
// Whether any of its white can lie here, whatever its lumps: all that whiteOfBore multiplies is nought elsewhere. (It was once
// asked only whether the wave had broken, and the whole stretch behind it was worked out for nothing: a tenth of a frame.)
bool reachesBore(vec4 bore) {
  return bore.x > 0.16 && bore.y > BORE_REACHES.x && bore.y < BORE_REACHES.y;
}
// How far this point counts as ahead of a bore's crest, 0 to 1. here: 0 where no bore runs, to 1.
float aheadOfBore(vec4 bore, float here) {
  return (1.0 - smoothstep(-0.6, 0.4, bore.y)) * here * smoothstep(0.02, 0.22, bore.x);
}
// About how white it is, not knowing its lumps, which move its edges by up to so much.
float mayBeWhite(vec4 bore, float thick) {
  float uneven = thick * boreHasSpread(bore);
  float within = min(bore.y + boreFootAhead(bore) + BORE_UNEVEN * uneven,
    BORE_HEAPED_TO.y * boreHeapedBehind(bore) - bore.y + 2.0 * uneven);
  return boreHasWhitened(bore, 0.6 * uneven)
    * smoothstep(-BORE_EDGES_MOVE, BORE_EDGES_MOVE, within);
}
#endif


// One swell train's tilt of the surface across its lines, for the shading of the open sea (see "Swell lines" in
// main). WATER_SWELL, a define written by water-materials.ts from the sea's config, adds up one SWELL_LINE(...) for
// each train, which hands this its numbers and main's swellTime, directionFromCentre and swellWobble.
float swellLine(float slope, float setPace, float variety, float frequency, float crests, float phase,
                float swellTime, float directionFromCentre, float swellWobble) {
  // (each train swells and fades, so the lines are uneven along their length)
  float setHeight = 0.70 + 0.30 * sin(uTime * setPace + directionFromCentre * 2.0 + variety);
  return slope * setHeight * cos(frequency * swellTime + crests * directionFromCentre + phase + swellWobble);
}

#define SWELL_LINE(SLOPE, SET_PACE, VARIETY, FREQUENCY, CRESTS, PHASE) swellLine(SLOPE, SET_PACE, VARIETY, FREQUENCY, CRESTS, PHASE, swellTime, directionFromCentre, swellWobble)

// One of the swells the wave model draws (waves.glsl), as the far sea shades it out past the wave mesh: its tilt of
// the surface here, + on a line's face and - on its back. It goes by the wave model's clock, so its lines run on
// into the mesh's waves: `arrival` is when the swell reaches this spot, and a crest is where `turns` is a whole
// number and a half. MODELLED_SWELL, a define written by water-materials.ts, adds up one MODELLED_SWELL_LINE(...)
// for each swell, as a tilt against the way it travels.
float modelledSwellLine(float arrival, float slope, float period, float variety, float swellWobble) {
  float turns = (uTime - arrival) / period + 0.5;
  return slope * setShare(turns, variety) * cos(6.2832 * (turns - 0.25) + swellWobble);
}

#define MODELLED_SWELL_LINE(TOWARDS, DELAY, SLOPE, PERIOD, VARIETY) (-TOWARDS * modelledSwellLine(dot(xz, TOWARDS) / OPEN_SEA_SPEED + seaFloorHere.DELAY, SLOPE, PERIOD, VARIETY, swellWobble))

// White horses far off: one family of wind-driven crests, `spacing` metres apart, travelling at `speed` m/s along
// `direction`. How white a breaking crest that stands up between this place and the eye makes it.
//   xz          the place; `bend` = metres by which the crests are bent here, so that they are not ruled lines
//   shorter     how many times shorter than in the open sea the stretches are that break
//   seed        sets where this family's crests break, apart from the other family's
//   rarity      how rarely a crest breaks
//   look        the level direction in which the eye looks at this place
//   rise        how many metres of water a breaking crest hides behind itself, seen from the eye (its height x
//               distance / the eye's height): it is this, not the foam lying flat, that shows as white dashes far out
//               on a real sea
//   crestsPerPixel   how far the place, counted in crests, changes from one pixel to the next
// A crest only breaks along stretches of itself, and each stretch only for a couple of seconds.
float whiteHorses(vec2 xz, float bend, float shorter, vec2 direction, float spacing, float speed,
                  float time, float seed, float rarity, vec2 look, float rise, float crestsPerPixel) {
  vec2 alongCrests = vec2(-direction.y, direction.x);
  // where this is, counted in crests
  float crests = (dot(xz, direction) + bend - speed * time) / spacing;
  float lookAlongCrests = dot(look, alongCrests);
  // (The place along a crest, scaled for the noise that says where it breaks.)
  float alongCrest = dot(xz, alongCrests) * 0.075 * shorter;
  float white = 0.0;

  // The white of a breaking crest standing up between this place and the eye.
  float lookAlongTravel = dot(look, direction);
  // (1 where the eye sees the crests broadside on, 0 where it sees them edge on)
  float broadside = abs(lookAlongTravel);
  if (broadside > 0.06) {
    // Far off, crests this close together could not be told apart, so only every 2nd, 4th, 8th... is drawn
    // (`stride`), the ones in between fading out as they recede. A crest between this place and the eye hides it if
    // it is near enough (`toCrestBetween`, in crests) for its height; it is white where the stretch of it in the line
    // of sight is breaking. A crest thinner than a pixel is drawn a pixel thick and fainter, so that it does not
    // flicker. (Each crest drawn far off stands for several, so more of its length is white.)
    float detailLevel = max(log2(crestsPerPixel / 0.16), 0.0);
    float stride = exp2(floor(detailLevel));
    float strides = crests / stride;
    // 1 where the crests run towards the eye, which then sees their fronts
    float seesFronts = step(lookAlongTravel, 0.0);
    float drawnCrestAhead = ceil(strides);
    float behindDrawnCrest = drawnCrestAhead - strides;
    float toCrestBetween = mix(1.0 - behindDrawnCrest, behindDrawnCrest, seesFronts);
    // (a pixel, and the tallest a crest can stand, both measured in crests)
    float pixel = crestsPerPixel / stride * 1.25;
    float tallest = rise * broadside / (spacing * stride);
    if (toCrestBetween < min(max(tallest, pixel), 0.5)) {
      float crestBetween = drawnCrestAhead - 1.0 + seesFronts;
      float crestNumber = mod(crestBetween * stride, 1024.0);
      // where along the crest between the line of sight crosses it
      float metresToCrestBetween = toCrestBetween * spacing * stride;
      float alongCrestSeen = alongCrest - metresToCrestBetween / broadside * lookAlongCrests * 0.075;
      float threshold = rarity - 0.05 * min(detailLevel, 3.0);
      float breakingNow = noise(vec2(crestNumber * 7.31 + seed + time * 0.6, alongCrestSeen + crestNumber * 3.7));
      float breaking = smoothstep(threshold, threshold + 0.1, breakingNow);
      // (only where it breaks in earnest; a ragged top)
      float raggedTop = 0.65 + 0.35 * sin(alongCrestSeen * 31.0 + crestNumber)
        * sin(alongCrestSeen * 13.7 + 1.3 * crestNumber);
      breaking = smoothstep(0.1, 0.6, breaking) * raggedTop;
      // (less white shows from behind a crest)
      float whiteBand = tallest * mix(0.75, 1.0, seesFronts) * breaking;
      float bandDrawn = min(max(whiteBand, pixel), 0.5);
      float inWhiteBand = 1.0 - smoothstep(0.35 * bandDrawn, bandDrawn, toCrestBetween);
      float fainterIfThin = pow(min(1.0, whiteBand / pixel), 0.6);
      float fadingOut = mix(1.0, 1.0 - fract(detailLevel), mod(crestBetween, 2.0));
      float notEdgeOn = smoothstep(0.06, 0.22, broadside);
      float pastCrestLine = smoothstep(0.0, min(pixel * 0.8, bandDrawn * 0.3), toCrestBetween);
      white = inWhiteBand * fainterIfThin * fadingOut * notEdgeOn * pastCrestLine;
    }
  }
  return white;
}


// Where on a lace pattern (0..1) foam of this density (0..1) starts to show: above the top of the pattern (nowhere)
// with no foam, below its bottom (everywhere) with thick foam.
float laceThreshold(float density) {
  return mix(1.0, -0.12, density * density * (3.0 - 2.0 * density));
}

// The same for foam on the sheet of water that runs up the sand: there it is lace - a net of white threads with
// the sand showing in every mesh of it - until it is nearly as thick as it can be, and only then a sheet. (By
// laceThreshold, anything more than thin foam on the sand was a white sheet with a few pools in it.)
float laceThresholdOnSand(float density) {
  return 1.0 - LACE_OPENS_BY * smoothstep(0.0, LACE_UNTIL, density)
    - (1.12 - LACE_OPENS_BY) * smoothstep(LACE_UNTIL, 1.0, density);
}

// Foam of this density drawn over a lace pattern, where the pattern is above `threshold` (laceThreshold of the
// density): the more foam, the more of the pattern it covers, from lace where it is thin to a white sheet with
// holes where it is thick. Its edges are softer further from the eye.
float foamAsLace(float density, float threshold, float lacePattern, float cameraDistance) {
  float laceFullFrom = threshold + 0.14 + 0.5 * smoothstep(15.0, 90.0, cameraDistance);
  return smoothstep(threshold, laceFullFrom, lacePattern) * (0.62 + 0.38 * density);
}


// Foam round the things standing in the surf: 1 at a rock's edge, fading out over half a metre and more (more round
// a bigger rock). The things are spread right round the atoll, so they come in groups of four neighbours, each
// with a circle that holds all its foam (surf-obstacles.ts): only inside a group's circle are its four asked
// after, and of those only the ones whose foam reaches here, where every dot of water near the beach used to work
// out its distance from all sixteen.
float foamRoundObstacles(vec2 xz) {
  float foam = 0.0;
  for (int group = 0; group < 4; group++) {
    vec3 circle = uSurfObstacleGroups[group];
    vec2 fromCircle = xz - circle.xy;
    if (dot(fromCircle, fromCircle) < circle.z * circle.z) {
      for (int i = 0; i < 4; i++) {
        vec3 obstacle = uSurfObstacles[group * 4 + i];
        vec2 fromObstacle = xz - obstacle.xy;
        float reach = obstacle.z + OBSTACLE_FOAM_REACH + OBSTACLE_FOAM_REACH_BY_RADIUS * obstacle.z;
        if (obstacle.z > 0.0 && dot(fromObstacle, fromObstacle) < reach * reach) {
          float fromEdge = length(fromObstacle) - obstacle.z;
          foam = max(foam, 1.0 - smoothstep(0.02, OBSTACLE_FOAM_REACH + OBSTACLE_FOAM_REACH_BY_RADIUS * obstacle.z,
            fromEdge));
        }
      }
    }
  }
  return foam;
}

// A distance off the beach as the distance it would be due south, and back (alongReef and offshoreOfReef in
// island-shape/shore.glsl), for a direction in which the reef has `share` of its full width.
float alongReefBy(float offshore, float share) {
  return min(offshore, REEF_BEGINS) + max(offshore - REEF_BEGINS, 0.0) / share;
}
float offshoreOfReefBy(float along, float share) {
  return min(along, REEF_BEGINS) + max(along - REEF_BEGINS, 0.0) * share;
}

// The ground's height at p (x, z), in metres above the still sea: the island's formula, or, with
// WATER_FLOOR_FROM_PICTURE, a reading of the picture made from it. (On Ryan's phone the formula, worked out for
// every dot of water, is the dearest arithmetic in all this colouring, and a reading costs next to nothing. The
// picture has no mipmaps, so it may be read inside a branch.)
float groundHeightAt(vec2 p) {
  #ifdef WATER_FLOOR_FROM_PICTURE
  return texture2D(uFloorHeight, p / FLOOR_HEIGHT_SPAN + 0.5).r;
  #else
  return hgt(p.x, p.y);
  #endif
}

// Where the ground stands so many metres over the water's surface it hides it. (More than the ground's triangles may lie
// below the picture of its height.)
const float LAND_COVERS_FROM = 0.35;

// The detail texture read inside a branch: with the steps by which the place changes from one dot of the screen to the next,
// which must be worked out before the branch (docs/DEVICE_NOTES.md).
vec4 detailAt(vec2 place, vec2 stepX, vec2 stepY) {
  return texture2DGradEXT(uDetail, place, stepX, stepY);
}

// The foam's finest reading, 1.3 m across, which only drifts: the foam's lace and bubbles, and from under water the surface's
// finest facets.
vec2 turnedForFine(vec2 place) {
  return vec2(-place.x + place.y, -place.x - place.y) * (0.71 * 0.77);
}
vec4 fineLaceAt(vec2 laceFrom, vec2 stepX, vec2 stepY) {
  return detailAt(turnedForFine(laceFrom) + uTime * vec2(-0.05, -0.06), turnedForFine(stepX), turnedForFine(stepY));
}
// And the one as fine as the small ripples.
vec2 turnedForSmall(vec2 place) {
  return vec2(place.x * 0.28 + place.y * 0.96, -place.x * 0.96 + place.y * 0.28);
}

// (for a whitecap's, whose meshes are longer along the wind: WHITECAP_NET_DRAWN_OUT)
vec2 drawnOutAlongWind(vec2 place) {
  return place - WIND_DIR * (WHITECAP_NET_DRAWN_OUT * dot(place, WIND_DIR));
}

vec4 smallLaceAt(vec2 laceFrom, vec2 stepX, vec2 stepY) {
  return detailAt(turnedForSmall(laceFrom) * 0.23 + uTime * vec2(0.031, 0.017), turnedForSmall(stepX) * 0.23, turnedForSmall(stepY) * 0.23);
}
// A broad lace, with holes a stride and more across, which shows from as far as foam is seen at all, bent by a broader
// reading still: straight, its meshes were all of a size, a giraffe's skin.
vec4 broadLaceAt(vec2 laceFrom, vec2 stepX, vec2 stepY, out vec4 bends) {
  bends = detailAt(turnedForSmall(laceFrom) * LACE_BENDS_A_METRE + 0.31,
    turnedForSmall(stepX) * LACE_BENDS_A_METRE, turnedForSmall(stepY) * LACE_BENDS_A_METRE);
  return detailAt(turnedForSmall(laceFrom).yx * BROAD_LACE_A_METRE + LACE_BENDS_BY * (bends.rg - 0.5) + uTime * vec2(0.004, 0.006),
    turnedForSmall(stepX).yx * BROAD_LACE_A_METRE, turnedForSmall(stepY).yx * BROAD_LACE_A_METRE);
}

// How many metres of the sea a dot of the screen is across. (Along the view a dot is long, but the ripples' picture is read
// by as much of its breadth: ripples-picture.ts's mostAnisotropy.)
float dotOfSeaAcross(vec2 stepX, vec2 stepY) {
  return max(min(length(stepX), length(stepY)), max(length(stepX), length(stepY)) / RIPPLES_READ_ALONG);
}

// How much of the water the foam hides that an old whitecap has left, or a small wave on the lagoon's shore: a net of
// threads near the eye, and where a dot is wider than those a pale veil. By how much foam there is, the foam's two readings,
// the streaks along the wind and the billows.
float whatWhitecapsLeave(float windFoam, vec4 lacesSmall, vec4 lacesFine, float streaks, float billows, float dotAcross,
  float inLagoon) {
  float ofFullest = min(windFoam / WHITECAPS_LEAVE, 1.0);
  float net = (0.58 * lacesSmall.a + 0.50 * lacesFine.a) * (0.60 + 0.80 * streaks);
  float netCut = mix(WHITECAP_NET_CUT.y, WHITECAP_NET_CUT.x, ofFullest);
  float inThreads = clamp((net - netCut + WHITECAP_NET_BEGINS) / WHITECAP_NET_COMES_OVER, 0.0, 1.0);
  float asNet = WHITECAP_NET_HIDES * inThreads * inThreads * (0.45 + 0.55 * inThreads)
    + WHITECAP_FILM * smoothstep(-0.25, 0.1, net - netCut);
  float broadly = 0.45 * billows + 0.30 * streaks + 0.25 * lacesSmall.b;
  float veilCut = mix(WHITECAP_VEIL_CUT.y, WHITECAP_VEIL_CUT.x, ofFullest);
  float veil = smoothstep(veilCut, veilCut + WHITECAP_VEIL_COMES_OVER, broadly) * smoothstep(0.08, 0.5, windFoam);
  return mix(asNet, WHITECAP_VEIL_HIDES * veil, smoothstep(WHITECAP_THREADS_LOST.x, WHITECAP_THREADS_LOST.y, dotAcross))
    * (1.0 - 0.3 * inLagoon);
}

// How far a dot of such foam faces the sun, 0 to 1, by the way its lumps lean.
float frothFacesSun(vec3 waveNormal, vec2 lumps) {
  float facesSun = dot(normalize(waveNormal + vec3(lumps.x, 0.0, lumps.y) * WHITECAP_LUMPS), uSunDirection);
  return clamp(facesSun * 1.1 + 0.2, 0.0, 1.0);
}

#ifdef WATER_IS_BREAKER
// The detail texture and the billows laid out along the falling lip. onLip: the direction from the centre, metres from the
// lip's tip, and how far its threads are drawn out; `across` and `down` say what each of the three counts for on the picture.
vec2 laidOnLip(vec3 onLip, vec3 across, vec3 down) {
  return vec2(dot(onLip, across), dot(onLip, down));
}
vec4 detailOnLip(vec3 onLip, vec3 stepX, vec3 stepY, vec3 across, vec3 down, float from) {
  return texture2DGradEXT(uDetail, laidOnLip(onLip, across, down) + vec2(0.0, from),
    laidOnLip(stepX, across, down), laidOnLip(stepY, across, down));
}
vec4 billowsOnLip(vec3 onLip, vec3 stepX, vec3 stepY, vec3 across, vec3 down, float from) {
  return texture2DGradEXT(uBillows, laidOnLip(onLip, across, down) + vec2(0.0, from),
    laidOnLip(stepX, across, down), laidOnLip(stepY, across, down));
}
#endif

// A place, or a slope, as a picture laid along `way` (of unit length) has it, along that way and to its left; and back.
vec2 alongAndLeft(vec2 place, vec2 way) {
  return vec2(dot(place, way), dot(place, vec2(-way.y, way.x)));
}
// Where a reading is made: on its own way over the sea, and gone along with the wind.
vec2 onRipples(vec2 xz, vec2 way, float aMetre, float aSecond, float time) {
  return alongAndLeft(xz, way) * aMetre - vec2(time * aSecond, 0.0);
}
vec2 backFromAlongAndLeft(vec2 onPicture, vec2 way) {
  return onPicture.x * way + onPicture.y * vec2(-way.y, way.x);
}

// The surface as the ripples tilt it, for an eye under it: the wave's own slope (waveUp, the mesh's), the three
// ripple readings and a finer one made for it alone, turned back to the world's axes as the top side turns them. Less in
// a light air, and never quite flat.
vec3 rippledFromBelow(vec3 waveUp, vec2 largeSlope, vec2 mediumSlope, vec2 smallSlope, vec2 finestSlope) {
  float ruffling = mix(RIPPLES_FROM_BELOW.x, RIPPLES_FROM_BELOW.y, clamp(uWind / USUAL_WIND, 0.0, 1.0));
  vec2 slope = (largeSlope * 0.2 + mediumSlope * 0.4 + smallSlope * 1.0 + finestSlope * 0.7) * ruffling;
  return normalize(normalize(waveUp) + vec3(-slope.x, 0.0, -slope.y));
}

// From under water the surface is two things. Overhead, and out to about 49 degrees from straight up, it is a
// window: all the sky from horizon to horizon is drawn together into that round of it, with the sun and the clouds
// in it, and every ripple bends it. Further out no light from above comes down the line of sight at all, and the
// surface is a mirror of what lies under it: pale sand and dark coral heads in shallow water, the dark in deep.
// (Snell's window.) Between the two the mirror comes in as Fresnel's law has it, and ripples too small to draw
// leave a pale sheen on it. Foam is neither: a lit cloud. What is seen then comes to the eye through the water
// between, like anything else (through-water.glsl).
// towardsCamera: from this point of the surface to the eye. surfaceUp: the surface's normal (either way up).
// xz: where this point is. waterDepth: how deep the water is under it. gathered: how much of the light the ripples
// gather here, 0 to 1 (a half is as much as on flat water), broadly (x) and by their finest facets (y). foam: how
// much foam lies here, 0 to 1; foamLumps: its pattern, in broad lumps (x) and in bubbles (y).
vec3 seenFromUnderWater(vec3 towardsCamera, float cameraDistance, vec3 surfaceUp, vec2 xz, float waterDepth,
    vec2 gathered, float foam, vec2 foamLumps) {
  vec3 sight = -towardsCamera;
  vec3 up = surfaceUp.y < 0.0 ? -surfaceUp : surfaceUp;
  // (1 where the line of sight meets the surface square on)
  float squareness = dot(sight, up);
  // Out into the air: the line of sight is bent away from straight up, and where this is nothing or less it does
  // not get out at all.
  float getsOut = 1.0 - WATER_INDEX * WATER_INDEX * (1.0 - squareness * squareness);
  float squareInAir = sqrt(max(getsOut, 0.0));
  float slanting = 1.0 - squareInAir;
  float slanting2 = slanting * slanting;
  float mirrors = MIRRORED_SQUARE_ON + (1.0 - MIRRORED_SQUARE_ON) * slanting2 * slanting2 * slanting;
  vec3 intoAir = normalize(WATER_INDEX * sight + (squareInAir - WATER_INDEX * squareness) * up);
  float daylight = (0.25 + 0.75 * uDaylight) * (1.0 - 0.8 * NIGHT);

  // The sky through the window, as the sky dome draws it (sky/sky-gradient.glsl), with the sun and its glow. The
  // sun is no disc from here: the ripples smear it into a dazzle, and break that into pieces that dance.
  float sunShows = 1.0 - NIGHT;
  vec3 sky = skyGradient(normalize(intoAir.xz + 1e-5), clamp(intoAir.y, 0.0, 1.0));
  float fromSun = sqrt(max(0.0, 2.0 - 2.0 * dot(intoAir, uSunDirection)));
  float sunsDazzle = exp(-fromSun * fromSun / (SUNS_DAZZLE_ACROSS * SUNS_DAZZLE_ACROSS));
  // (And through ripples the sun is in a thousand places at once: every facet that bends its light to the eye
  // glints, thick about where the sun stands and thinning away from it. The window in the photographs is a field
  // of such white pieces on blue, not a smooth sky.)
  float nearTheSun = exp(-fromSun * fromSun / (SUN_GLINTS_OVER * SUN_GLINTS_OVER));
  float sunGlintsFrom = mix(SUN_GLINTS_FROM.x, SUN_GLINTS_FROM.y, nearTheSun);
  float sunGlints = smoothstep(sunGlintsFrom, sunGlintsFrom + GLINT_EDGE, gathered.y) * nearTheSun;
  sky += uSunColour * sunShows * (sunsBroadGlow(fromSun) * 1.3 + 0.45 * exp(-fromSun * 9.0)
    + SUNS_DAZZLE * sunsDazzle + SUN_GLINTS * sunGlints);
  // (the moon, by night)
  float fromMoon = sqrt(max(0.0, 2.0 - 2.0 * dot(intoAir, uMoonDirection)));
  sky += MOONLIGHT * NIGHT * (0.25 * exp(-fromMoon * 8.0)
    + exp(-fromMoon * fromMoon / (SUNS_DAZZLE_ACROSS * SUNS_DAZZLE_ACROSS)));
  // The clouds, from the sky's own pictures, as the top side mirrors them. (Only in the window: the pictures have
  // no mipmaps, and may be read inside a branch.)
  if (mirrors < 1.0) {
    float across = atan(intoAir.z, intoAir.x) / FULL_TURN + 0.5;
    float upSky = -0.5 + sqrt(0.25 + 2.0 * asin(clamp(intoAir.y, 0.0, 1.0)) / QUARTER_TURN);
    vec4 clouds = mix(texture2DLodEXT(uSkyPictureFrom, vec2(across, upSky), 0.0), texture2DLodEXT(uSkyPictureTo, vec2(across, upSky), 0.0),
      uSkyPictureBlend);
    // (red was divided by 2.3 to fit in the picture)
    sky = sky * (1.0 - clouds.a + clouds.b)
      + uCloudInSun * clouds.r * mix(2.4, 1.85, uDaylight) + uCloudInShade * clouds.g * 0.82;
  }
  float lensed = 1.0 + WINDOW_LENSED * (gathered.x - 0.5);
  vec3 window = sky * WINDOW_BRIGHTER * lensed;

  // The mirror. The line of sight goes down from the surface as steeply as it came up to it, and meets the floor
  // so far off: there the floor is as deep as its picture says, and a coral head stands or does not (the reef's
  // map: neither picture has mipmaps). So the mirror shows the pale shallows and the dark heads, bent by every
  // ripple, and beyond them the water's own colour.
  vec3 mirroredSight = sight - 2.0 * squareness * up;
  float toTheFloor = min(waterDepth / max(-mirroredSight.y, 0.1), MIRROR_REACHES);
  vec2 onFloor = xz + mirroredSight.xz * toTheFloor;
  float depthThere = max(uSeaLevel - groundHeightAt(onFloor), 0.0);
  vec2 reefUvThere = onFloor / REEF_MAP_SPAN + 0.5;
  float headThere = 0.0;
  if (abs(reefUvThere.x - 0.5) < 0.49 && abs(reefUvThere.y - 0.5) < 0.49) {
    headThere = smoothstep(0.25, 0.85, texture2D(uReefMap, reefUvThere).g);
  }
  vec3 floorLit = mix(FLOOR_IN_THE_MIRROR, HEAD_IN_THE_MIRROR, headThere)
    * exp(-depthThere * vec3(0.05, 0.02, 0.015)) * daylight;
  vec3 mirror = seenThroughWater(floorLit, uUnderWaterColour, toTheFloor, mirroredSight.y);
  // (The glints: the surface's finest facets tip far enough, here and there, to show the low sky and the sun's
  // light in it. Thick just outside the window's edge, fewer further out, and each one crisp: dark mirror and
  // bright glint side by side are what make the underside look like metal.)
  float nearTheWindow = exp(min(getsOut, 0.0) / GLINTS_DIE_OVER);
  // (far off they are the tips of coarser ripples: fewer of those are let glint, so that the far surface is
  // set with small pieces and not with slabs)
  float glintsFrom = mix(GLINTS_FROM.x, GLINTS_FROM.y, nearTheWindow) + 0.05 * smoothstep(8.0, 30.0, cameraDistance);
  float glints = smoothstep(glintsFrom, glintsFrom + GLINT_EDGE, gathered.y) * (0.3 + 0.7 * nearTheWindow);
  vec3 glintLight = (0.8 * uSkyHorizon + 0.7 * uSunColour * sunShows) * WINDOW_BRIGHTER * daylight;
  mirror = mix(mirror, glintLight, clamp(glints + SHEEN_AT_WINDOWS_EDGE * nearTheWindow, 0.0, 1.0));

  vec3 colour = mix(window, mirror, mirrors);

  // Foam: a ceiling of bubbles with the daylight in it, ragged at its edges, and in it a grain of the bubbles
  // themselves.
  float foamCover = smoothstep(0.18, 0.6, foam + (foamLumps.x - 0.5) * 0.3);
  // (The lace is a bright net with dark holes: turned over, bright bubbles packed together. Faintly: drawn
  // strongly it was a hide of dark spots.)
  float bubbles = 1.0 - smoothstep(0.3, 0.8, foamLumps.y);
  vec3 foamLit = mix(THIN_FOAM_FROM_BELOW, THICK_FOAM_FROM_BELOW, smoothstep(0.45, 1.0, foam))
    * (0.74 + 0.36 * foamLumps.x + 0.07 * bubbles) * daylight;
  colour = mix(colour, foamLit, foamCover * 0.92);

  return seenThroughWater(colour, uUnderWaterColour, cameraDistance, sight.y);
}

#ifdef WATER_STANDS_STEEP
// What the water before the big wave mirrors of it, along a ray (`mirrored`, of unit length): its colour, and how much of
// what the ray meets it is. `outwards` is the way from the atoll's centre, whence the wave comes.
vec4 waveInTheMirror(vec3 mirrored, vec2 outwards) {
  float height = vWaveAhead.y;
  float white = vWaveAhead.z;
  float toItsFront = vWaveAhead.x - mix(MIRRORED_FRONT_AHEAD.x, MIRRORED_FRONT_AHEAD.y, white) * height;
  float towardsIt = dot(mirrored.xz, outwards);
  float meetsAt = mirrored.y * max(toItsFront, 0.0) / max(towardsIt, 0.05);
  float top = max(mix(MIRRORED_WAVE_TOP.x, MIRRORED_WAVE_TOP.y, white) * height, 0.1);
  float smears = MIRRORED_WAVE_SMEARS.x * top + MIRRORED_WAVE_SMEARS.y * max(toItsFront, 0.0);
  float meetsIt = (1.0 - smoothstep(top - smears, top + smears, meetsAt))
    * smoothstep(0.05, 0.3, towardsIt) * smoothstep(-0.3, 1.0, toItsFront)
    * (1.0 - smoothstep(MIRRORS_WAVE_WITHIN.x, MIRRORS_WAVE_WITHIN.y, vWaveAhead.x))
    * smoothstep(MIRRORS_WAVE_OF.x, MIRRORS_WAVE_OF.y, height) * smoothstep(0.0, 0.8, vWaveAhead.w);
  float upIt = clamp(meetsAt / top, 0.0, 1.0);
  vec3 face = waterBodyColour(mix(MIRRORED_FACE_DEPTH.x, MIRRORED_FACE_DEPTH.y, upIt), FACE_LIT_OFF_FLOOR,
    SCATTERED_IN_FACE) * waterInThisLight(uDaylight, NIGHT);
  vec3 whiteWater = foamInThisLight(uDaylight, NIGHT) * whiteWaterLight(MIRRORED_WHITE_LIT, upIt,
    sunIsBehind(mirrored.xz, uSunDirection, NIGHT));
  return vec4(mix(face, whiteWater, white), meetsIt);
}
#endif

void main() {
  // (Where the breaker's strip ends and the sea's own mesh takes over.)
  #ifdef WATER_IS_BREAKER
  if (!isOnOneCrest(vStrip)) discard;
  #endif
  #ifdef WATER_LEAVES_STRIP_BY_DOT
  float stripsOverlap = mix(STRIPS_OVERLAP.x, STRIPS_OVERLAP.y,
    smoothstep(OVERLAP_GROWS.x, OVERLAP_GROWS.y, distance(cameraPosition, vWaterPosition)));
  if (vStrip > stripsOverlap) discard;
  #endif
  // (Both meshes reach metres up the beach, under the sand, which is drawn after them and covers them. To an eye on the
  // beach that is half the screen: all of it was coloured, and not a dot of it seen. They are given any colour, and not
  // left out by "discard": water.vert.glsl says what that costs, at LEFT_OUT_FROM.)
  #ifdef WATER_STANDS_STEEP
  if (groundHeightAt(vWaterPosition.xz) > vWaterPosition.y + LAND_COVERS_FROM) {
    gl_FragColor = vec4(PLAIN_WATER, 1.0);
    return;
  }
  #endif
  // (WATER_BARE: a debug switch draws the wave mesh in one colour and works out nothing more, to see what all of
  // its colouring costs.)
  #ifdef WATER_BARE
  gl_FragColor = vec4(PLAIN_WATER, 0.95);
  return;
  #endif

  // ---- Where this point is ----

  vec2 xz = vWaterPosition.xz;
  // (the metres of sea from one pixel to the next)
  vec2 pixelStepX = dFdx(vWaterPosition.xz);
  vec2 pixelStepY = dFdy(vWaterPosition.xz);
  vec3 toCamera = cameraPosition - vWaterPosition;
  float cameraDistance = length(toCamera);
  vec3 towardsCamera = toCamera / cameraDistance;
  float directionFromCentre = atan(xz.y, xz.x);
  float distanceFromCentre = length(xz);
  // The shore in this direction: how far from the centre the ocean's shoreline lies, the reef's share of its full
  // width, and the land's width. Read from a picture of them round the atoll, where every dot of water used to
  // work out their eight sines. (The picture has no mipmaps: it may be read anywhere.)
  #ifdef WATER_SHORE_FROM_PICTURE
  vec4 shoreRound = texture2D(uShoreRound, vec2(directionFromCentre / FULL_TURN + 0.5, 0.5));
  float oceanShoreRadius = shoreRound.r + SHORE_ROUND_FROM;
  float reefsShare = shoreRound.g;
  float landsWidth = shoreRound.b;
  #else
  float oceanShoreRadius = islandR(directionFromCentre);
  float reefsShare = reefShare(directionFromCentre);
  float landsWidth = landW(directionFromCentre);
  #endif

  // ---- The lagoon, and the gap in it ----

  #ifdef WATER_IS_LAGOON
  // (none of it at the inlet, all of it out of reach of what comes in there)
  float inLagoon = lagoonIsClosedIn(distance(xz, LAGOON_INLET), metresInLagoon(oceanShoreRadius, distanceFromCentre));
  // In a high wind small waves stand up on the lagoon's beaches, in a mesh of their own (lagoon-shore-band.ts, IS_SHORE_BAND
  // = 1; lagoon-shore-band.vert.glsl lifts it): a strip from BAND_UP_BEACH up the beaches (and the sandbank's) to
  // BAND_OUT_INTO_LAGOON out, drawn within BAND_SHOWN_WITHIN of the eye. Where it is drawn the flat sheet leaves a gap for it;
  // and the band draws nothing outside that.
  #ifdef WATER_LEAVES_SHORE_BAND
  // (landward: metres on the land side of the water's edge, of the lagoon's own shore or of the sandbank's,
  // whichever is nearer)
  float landwardOfLagoonShore = distanceFromCentre - oceanShoreRadius + landsWidth;
  float landwardOfSandbankShore = SANDBANK_RADIUS - length(xz - vec2(sandbankX(), sandbankZ()));
  float landward = max(landwardOfLagoonShore, landwardOfSandbankShore);
  float laps = BAND_LAPS_LAGOON * (1.0 - IS_SHORE_BAND);
  float inBand = step(laps - BAND_OUT_INTO_LAGOON, landward) * step(landward, BAND_UP_BEACH)
    * step(BAND_KEEPS_FROM_INLET + laps, distance(xz, LAGOON_INLET))
    * step(cameraDistance, BAND_SHOWN_WITHIN);
  if (abs(inBand - IS_SHORE_BAND) > 0.5) discard;
  #endif
  #else
  const float inLagoon = 0.0;
  #endif

  // ---- The foam lying on the sea ----

  // (thick here, 0 to 1; how full of bubbles the water is; and where the lace that it is drawn in was made: the water
  // has carried it from there. The picture has no mipmaps: it may be read anywhere.)
  float waveFoam = vWaveState.x;
  float bubblesInWater = waveFoam;
  vec2 laceFrom = xz;
  float foamLyingHere = 0.0;
  #ifdef WATER_KEEPS_FOAM
  float restsAt = length(vWaterAtRest);
  float restsOffshore = restsAt - oceanShoreRadius;
  vec2 outOverSea = vWaterAtRest / restsAt;
  vec4 lyingFoam = texture2D(uFoam, foamPicturePlace(directionFromCentre, restsOffshore))
    * heldByFoamPicture(directionFromCentre, restsOffshore);
  foamLyingHere = lyingFoam.r;
  waveFoam = max(waveFoam, foamLyingHere);
  bubblesInWater = max(bubblesInWater, lyingFoam.g);
  vec2 carriedBy = lyingFoam.b * vec2(-outOverSea.y, outOverSea.x) + lyingFoam.a * outOverSea;
  laceFrom -= carriedBy;
  #endif

  // ---- The ripples ----

  // Ripples: their picture read three times, 41 m, 13 m and 4 m across, each copy turned its own way, so the eye finds
  // no repeat. Far away the GPU blends each copy smooth by itself. (The clock is wrapped, so that the readings stay
  // exact however long the game has run: after RIPPLES_REPEAT seconds each is back where it began.)
  // (They are read here, before the branch below: the underside is bent by them as the top is.)
  // (They belong to the water and not to the wave, which passes under them and lifts them; and on a wave they are read
  // a little further out for each metre the water stands higher. By their place on the sea alone they were smeared down
  // an upright face. By where the water lay at rest, they were drawn out sixfold on a face about to break, until the
  // texture's own dots showed. But a wave that breaks takes the water of its face and its lip along with it, and the
  // ripples with the water: breaker-shapes.ts. And over the reef each wave carries the water in and lets it back, and
  // all that floats on it: the foam's picture says how far.)
  #ifdef WATER_STANDS_STEEP
  float ripplesFurtherOut = (vWaterPosition.y - uSeaLevel) * RIPPLES_CLIMB;
  #ifdef WATER_IS_BREAKER
  ripplesFurtherOut += vWaterCarried;
  #endif
  vec2 ripplesFrom = xz + xz / max(distanceFromCentre, 1e-3) * ripplesFurtherOut - carriedBy;
  #elif defined(WATER_IS_LAGOON)
  // (as in the wave mesh, or they broke off along the line where the two meet)
  vec2 ripplesFrom = xz + xz / max(distanceFromCentre, 1e-3) * (vWaterPosition.y - uSeaLevel) * RIPPLES_CLIMB;
  #else
  vec2 ripplesFrom = xz;
  #endif
  float rippleTime = mod(uTime, RIPPLES_REPEAT);
  vec2 onLarge = onRipples(ripplesFrom, LARGE_RIPPLES_WAY, RIPPLES_A_METRE.x, RIPPLES_A_SECOND.x, rippleTime);
  vec2 onMedium = onRipples(ripplesFrom, MEDIUM_RIPPLES_WAY, RIPPLES_A_METRE.y, RIPPLES_A_SECOND.y, rippleTime);
  vec2 onSmall = onRipples(ripplesFrom, SMALL_RIPPLES_WAY, RIPPLES_A_METRE.z, RIPPLES_A_SECOND.z, rippleTime);
  // (soft blotches of the same two sizes, for the lumps of foam, the gusts and the slicks as well)
  float blotchesLarge = texture2D(uDetail, onLarge).b;
  float blotchesMedium = texture2D(uDetail, onMedium).b;
  vec3 ripplesTurned = rippleTime * RIPPLES_TURN.xyz + RIPPLES_OUT_OF_STEP * blotchesLarge;
  vec3 ripplesLarge = ripplesAt(texture2D(uRipples, onLarge, RIPPLES_SMOOTHER), ripplesTurned.x);
  vec3 ripplesMedium = ripplesAt(texture2D(uRipples, onMedium, RIPPLES_SMOOTHER), ripplesTurned.y);
  vec3 ripplesSmall = ripplesAt(texture2D(uRipples, onSmall, RIPPLES_SMOOTHER), ripplesTurned.z);
  vec2 largeSlope = backFromAlongAndLeft(ripplesLarge.xy, LARGE_RIPPLES_WAY);
  vec2 mediumSlope = backFromAlongAndLeft(ripplesMedium.xy, MEDIUM_RIPPLES_WAY);
  vec2 smallSlope = backFromAlongAndLeft(ripplesSmall.xy, SMALL_RIPPLES_WAY);
  // One slow reading, 250 m across and drifting, for the wind's gusts and slicks (below).
  // (In it, too, are the longest waves the wind has raised, five to fifty metres long: far off, where the shorter are finer
  // than a dot, they are what shows.)
  vec2 onLong = onRipples(xz, LONG_RIPPLES_WAY, LONG_RIPPLES_A_METRE, RIPPLES_A_SECOND.w, rippleTime);
  float windPatches = texture2D(uDetail, onLong).b;
  vec3 ripplesLong = ripplesAt(texture2D(uRipples, onLong),
    rippleTime * RIPPLES_TURN.w + RIPPLES_OUT_OF_STEP * windPatches);
  vec2 longSlope = backFromAlongAndLeft(ripplesLong.xy, LONG_RIPPLES_WAY);
  // (How the place the foam's readings are made at changes from one dot of the screen to the next: they are made inside
  // branches, where the card cannot work it out for itself.)
  vec2 laceStepX = dFdx(laceFrom);
  vec2 laceStepY = dFdy(laceFrom);

  // From under water none of what follows shows: the surface is its underside alone.
  #ifdef WATER_SEEN_FROM_BELOW
  {
    // (the water's depth here, as "How deep the water is" works it out below: the floor's picture has no mipmaps
    // and may be read anywhere)
    float depthBelow = vWaterPosition.y + SEA_FLOOR_DEPTH;
    if (IS_FLAT_SHEET < 0.5) depthBelow = vWaterPosition.y - groundHeightAt(xz);
    vec4 foamFine = fineLaceAt(laceFrom, laceStepX, laceStepY);
    // (The eye is seldom two metres under it, and the mirror doubles a ripple's slope: it needs them finer than the top
    // does. With the foam's soft blotches for its finest it was a few smooth slabs, "oily", where every photograph has
    // it streaked.)
    // (It turns twice for the small ones' once: a whole number of rounds, where the clock is wrapped.)
    vec2 onFinest = onRipples(ripplesFrom, MEDIUM_RIPPLES_WAY, RIPPLES_A_METRE.z * FINER_FROM_BELOW, FINEST_FROM_BELOW_A_SECOND,
      rippleTime);
    vec3 ripplesFinest = ripplesAt(texture2D(uRipples, onFinest, RIPPLES_SMOOTHER), ripplesTurned.z * 2.0);
    vec3 surfaceUp = rippledFromBelow(vWaterNormal, largeSlope, mediumSlope, smallSlope,
      backFromAlongAndLeft(ripplesFinest.xy, MEDIUM_RIPPLES_WAY));
    // (Each ripple is a lens too: it gathers the light here and spreads it there. Broadly, by the ripples that
    // are drawn; and finely, by facets a hand across, which glint. Far off the fine ones cannot be told apart,
    // and the glints go by coarser ripples, so that the far surface still glitters.)
    // (Three sizes of ripple together, so that the glints are of all sizes and lie in drifts, not in rows: by
    // the finest alone they were polka dots.)
    float nearFacets = foamFine.b * 0.44 + blotchesMedium * 0.56;
    // (and by the ripples' own heights: by the blotches alone the far glints were pale ovals, lily pads on a ceiling)
    float farFacets = 0.5 + (blotchesMedium - 0.5) * FAR_GLINTS_BY.x + (ripplesMedium.z + ripplesSmall.z) * FAR_GLINTS_BY.y;
    float fineFacets = mix(nearFacets, farFacets, smoothstep(6.0, 22.0, cameraDistance));
    vec2 gathered = vec2(blotchesMedium, fineFacets);
    // (and the foam the waves have left here: its lumps, in the ripples' own readings, and its bubbles, which
    // are the foam's lace seen from the other side)
    vec2 foamLumps = vec2(blotchesMedium * 0.6 + blotchesLarge * 0.25 + foamFine.a * 0.15, foamFine.a);
    vec3 underside = seenFromUnderWater(towardsCamera, cameraDistance, surfaceUp, xz, depthBelow, gathered,
      waveFoam, foamLumps);
    gl_FragColor = vec4(underside + (hash(gl_FragCoord.xy) - 0.5) * (2.0 / 255.0), 1.0);
  }
  #else

  // ---- How deep the water is ----

  // (under the far sea the floor lies as deep as the ground ever goes)
  float waterDepth = vWaterPosition.y + SEA_FLOOR_DEPTH;
  if (IS_FLAT_SHEET < 0.5) waterDepth = vWaterPosition.y - groundHeightAt(xz);
  #ifdef WATER_IS_LAGOON
  // the depth of still water over the sand, whatever stands on it
  float depthOverSand = waterDepth - (vWaterPosition.y - uSeaLevel);
  #endif
  // Where the floor falls away suddenly the water's colour does not: light spreads sideways in water, so the deep
  // water beside a shallow bank is lit by the bank, and the bank's edge is tinted by the deep beside it. So water
  // more than a little deep is coloured by its depth averaged over some metres round (the waves' picture of the
  // floor, sea-floor-pictures.ts). (Not the far sea, whose floor is not drawn. This is the water's own colour
  // only: how much it hides goes by the depth of the very thing behind it, below.)
  float liftOverSea = vWaterPosition.y - uSeaLevel;

  float hasFloor = 1.0 - IS_FLAT_SHEET;
  // (Under the far sea there is no floor to ask after: nothing is read there. The picture has no mipmaps, so it
  // may be read inside this branch.)
  // (The colour once went by the depth further on along the line of sight as well, for a low eye, as if the line
  // ran on straight under the surface. It does not: it is bent steeply down, and what is seen through a spot of
  // the surface lies nearly under it. By that rule the shallows of a shore that falls away steeply were the
  // colour of the deep beyond: a dark line along the lagoon islet's beach.)
  float depthRound = waterDepth;
  if (hasFloor > 0.5) depthRound = texture2D(uSeaFloor, xz / SEA_PICTURE_SPAN + 0.5).z + liftOverSea;
  float lightSpreads = DEPTH_SPREADS * smoothstep(0.2, 1.0, waterDepth) * hasFloor;
  float colouredAsDeep = mix(1.0, max(depthRound, 0.2) / max(waterDepth, 0.2), lightSpreads);

  // (WATER_STOPS_AFTER_...: six debug switches end the colouring here and at five places further on, and draw
  // what has been worked out so far as a rough colour, so that nothing before the place is left out and nothing
  // after it is worked out. Read with the frame rate, they say which part of the colouring costs the frames.)
  #ifdef WATER_STOPS_AFTER_DEPTH
  gl_FragColor = vec4(waterBodyColour(waterDepth * colouredAsDeep, 1.0, vec3(0.0)), 0.9);
  return;
  #endif
  float sunShows = 1.0 - NIGHT;
  float metresOffBeach = vWaveState.y;
  // (the same as a distance along the reef, whose zones lie at the same such distances all round: shore.glsl)
  float reefDistance = alongReefBy(metresOffBeach, reefsShare);
  float waveHeight = vWaveState.z;

  // ---- What the water's shape says of it ----


  vec3 waveNormal = normalize(vWaterNormal);
  float steep = clamp(1.0 - waveNormal.y, 0.0, 1.0);
  float overSeaLevel = vWaterPosition.y - uSeaLevel;
  // Whether this dot can carry foam. The patterns foam is drawn by are read only where it can, which most of the sea cannot:
  // read for every dot, they were half of all that the sea's shader reads.
  bool nearWhiteWater = false;
  bool isLip = false;
  #ifdef WATER_STANDS_STEEP
  nearWhiteWater = reachesBore(vMainBore) || reachesBore(vOtherBore);
  #endif
  #ifdef WATER_IS_BREAKER
  nearWhiteWater = nearWhiteWater || vWhiteMass.x > 0.0;
  isLip = vLip.z > 0.0 || vLip.w > 0.05;
  #endif
  // How far the wind's chop is the mesh's to draw here, and how high it stands, in its own typical heights.
  float ofChop = (1.0 - IS_FLAT_SHEET) * (1.0 - smoothstep(CHOP_IS_MESHES.x, CHOP_IS_MESHES.y, cameraDistance));
  float chopStands = vWaveState.w;

  // Where the wind may break a crest ("White horses", below, has what is drawn there), and how near breaking it is.
  #ifdef WATER_HAS_WHITECAPS
  // Near the eye it is the ripples' own crests that break, where a large one stands on a long one's back: how high the water
  // stands, in typical heights. The two run at their own paces, so a crest is that high for a second or two.
  // (And where the mesh has the wind's chop, it is the chop's crests.)
  float stands = (ripplesLarge.z + WHITECAPS_BY_LONG * ripplesLong.z + WHITECAPS_BY_MEDIUM * ripplesMedium.z)
    / RIPPLES_TYPICAL_HEIGHT * mix(1.0, RIPPLES_BREAK_ON_CHOP, ofChop) + WHITECAPS_BY_CHOP * chopStands;
  float downTheWind = dot(waveNormal.xz, WIND_DIR) * ofChop;
  // (what it leaves lies behind it, where the water still falls away from the crest)
  float behindIt = stands + WHITECAPS_TRAIL * ripplesLarge.x / RIPPLES_TYPICAL_HEIGHT - WHITECAPS_LEFT_ON_BACKS * downTheWind;
  stands += WHITECAPS_SPILL * downTheWind;
  float whitecaps = smoothstep(WHITECAPS_FROM_WIND, 1.0, uWind);
  float firstAreFew = WHITECAPS_FIRST_ARE_FEW.x
    * (1.0 - smoothstep(WHITECAPS_FROM_WIND, WHITECAPS_FIRST_ARE_FEW.y, uWind));
  float breaksAt = mix(WHITECAPS_BREAK_AT.x, WHITECAPS_BREAK_AT.y, whitecaps) + CHOP_BREAKS_LATER * ofChop + firstAreFew;
  bool mayBreak = max(stands, behindIt) > breaksAt - WHITECAPS_LEFT_OVER.x && cameraDistance < CHOP_IS_MESHES.y;
  // (Most of the sea is nowhere near it, and is spared the rest.)
  float sheltered = 0.0;
  bool mayHaveWhitecaps = mayBreak;
  #ifndef WATER_STANDS_STEEP
  mayHaveWhitecaps = mayHaveWhitecaps || cameraDistance > WHITECAPS_ARE_FAR.x;
  #endif
  if (mayHaveWhitecaps) {
    sheltered = max(inLagoon, step(reefDistance, FORE_REEF_BEGINS - 2.0));
    float openSeaWhitecaps = smoothstep(FORE_REEF_BEGINS + 5.0, FORE_REEF_BEGINS + 21.0, reefDistance)
      * smoothstep(1.0, 2.6, waterDepth);
    float reefFlatWhitecaps = (1.0 - smoothstep(CREST_BEGINS - 20.0, CREST_BEGINS - 8.0, reefDistance))
      * smoothstep(0.5, 1.1, waterDepth);
    float lagoonWhitecaps = smoothstep(1.6, 3.6, waterDepth);
    // (None where a swell stands up to break: they ran straight up its face, and it whitens in a way of its own.)
    float haveThemHere = mix(openSeaWhitecaps, mix(reefFlatWhitecaps, lagoonWhitecaps, inLagoon), sheltered)
      * (1.0 - smoothstep(0.25, 0.60, waveHeight));
    whitecaps *= haveThemHere;
    breaksAt = mix(WHITECAPS_BREAK_AT.x, WHITECAPS_BREAK_AT.y, whitecaps) + CHOP_BREAKS_LATER * ofChop + firstAreFew
      + SHELTERED_BREAKS_LATER * sheltered + LAGOON_BREAKS_LATER * inLagoon + WHITECAPS_GIVE_OUT * (1.0 - smoothstep(0.0, 0.4, haveThemHere));
    mayBreak = mayBreak && whitecaps > 0.003;
  }
  #endif

  // What a whitecap near the eye comes to here: x how much of the water it hides, y how full of its bubbles the water is,
  // z how far its froth faces the sun, w how far it stands out of its creases. A white crest where it is fresh, a net as
  // it thins, drawn out in streaks along the wind, and a pale veil from far off.
  // (It is worked out here, whole, and laid on the colour at the end. Worked out there, the dozen numbers it goes by were
  // carried through the mirror and the colouring, and cost every dot of the sea a twentieth more, whitecap or not.)
  vec4 whitecapHere = vec4(0.0, 0.0, 1.0, 1.0);
  #ifdef WATER_HAS_WHITECAPS
  if (mayBreak) {
    vec2 netFrom = drawnOutAlongWind(laceFrom);
    vec2 netStepX = drawnOutAlongWind(laceStepX);
    vec2 netStepY = drawnOutAlongWind(laceStepY);
    vec4 lacesSmall = smallLaceAt(netFrom, netStepX, netStepY);
    vec4 lacesFine = fineLaceAt(netFrom, netStepX, netStepY);
    vec4 windStreaks = detailAt(alongAndLeft(xz, WIND_DIR).yx * WIND_STREAKS_A_METRE + uTime * vec2(0.008, 0.02),
      alongAndLeft(pixelStepX, WIND_DIR).yx * WIND_STREAKS_A_METRE,
      alongAndLeft(pixelStepY, WIND_DIR).yx * WIND_STREAKS_A_METRE);
    vec4 billows = texture2DGradEXT(uBillows, (laceFrom - WIND_DIR * uTime * WHITECAP_ROLLS) * WHITECAP_BILLOWS_A_METRE,
      laceStepX * WHITECAP_BILLOWS_A_METRE, laceStepY * WHITECAP_BILLOWS_A_METRE);
    float downFront = smoothstep(WHITECAPS_TORN_ON_SLOPES.x, WHITECAPS_TORN_ON_SLOPES.y, downTheWind);
    float raggedAt = breaksAt + mix(WHITECAPS_BEGIN.x, WHITECAPS_BEGIN.y, downFront)
      + dot(WHITECAPS_RAGGED, vec2(0.5 - lacesSmall.b, 0.45 - lacesFine.a)) * (1.0 + WHITECAPS_RAGGED_DOWN_FRONT * downFront)
      + WHITECAPS_STREAKED_DOWN_FRONT * downFront * (0.5 - windStreaks.b)
      + WHITECAP_BILLOWS_TEAR * (0.55 - billows.a);
    // (the crest that is breaking now, which is white all through, and how far above the foot of its front this is)
    float fresh = smoothstep(raggedAt, raggedAt + mix(WHITECAPS_COME_OVER.x, WHITECAPS_COME_OVER.y, downFront), stands);
    float aboveFoot = mix(1.0, smoothstep(0.0, WHITECAP_FOOT_OVER, stands - raggedAt), downFront);
    float leftBehind = smoothstep(breaksAt - WHITECAPS_LEFT_OVER.x, breaksAt + WHITECAPS_LEFT_OVER.y, behindIt);
    float windFoam = max(fresh, WHITECAPS_LEAVE * leftBehind * (1.0 - mix(SHELTERED_FOAM_THINNER * sheltered, LAGOON_FOAM_THINNER, inLagoon)));
    float dotAcross = dotOfSeaAcross(pixelStepX, pixelStepY);
    float hides = max(whatWhitecapsLeave(windFoam, lacesSmall, lacesFine, windStreaks.b, billows.a, dotAcross, inLagoon), fresh)
      * smoothstep(0.03, 0.12, waterDepth);
    // (It is a heap of froth: lumps that face the sun and lumps that do not.)
    vec2 lumps = lacesSmall.rg + lacesFine.rg - 1.0 + (billows.rg - 0.5) * WHITECAP_BILLOWS_TILT;
    float outOfCreases = smoothstep(WHITECAP_CREASED.x, WHITECAP_CREASED.y, billows.a) * mix(WHITECAP_FOOT, 1.0, aboveFoot);
    whitecapHere = vec4(hides, windFoam, frothFacesSun(waveNormal, lumps), mix(1.0, outOfCreases, fresh));
  }
  #endif
  float foamRoundRocks = 0.0;
  bool wavesFoam = false;
  #ifdef WATER_STANDS_STEEP
  if (metresOffBeach < ROCKS_STAND_WITHIN) foamRoundRocks = foamRoundObstacles(xz);
  wavesFoam = foamRoundRocks > 0.0 || waveFoam > mix(LEAST_FOAM_SEEN.x, LEAST_FOAM_SEEN.y,
    smoothstep(LACE_SEEN_FROM.x, LACE_SEEN_FROM.x + 60.0, cameraDistance));
  #endif

  // ---- The patterns of a wave's face and of its lip ----

  // (Each group is read in a branch of its own, by steps worked out before it: detailAt, above. The foam's own are read where
  // the foam is drawn, at the end: read here, some twenty numbers of theirs were carried through the mirror and the colouring,
  // where the most are held at once, and that cost every dot of the sea, foam or not.)

  // Readings laid out along the shore have a seam on the west side of the atoll (direction = +-pi), so they are faded out
  // just there. (Only the two meshes the waves move have a shore to be laid along: the flat sheets are compiled without.)
  float awayFromSeam = smoothstep(0.0, 0.08, HALF_TURN - abs(directionFromCentre));
  float faceLine = 0.0;
  float fallingStreak = 0.5;
  #ifdef WATER_STANDS_STEEP
  vec2 alongShoreSteps = vec2(dFdx(directionFromCentre), dFdy(directionFromCentre));
  vec2 offBeachSteps = vec2(dFdx(metresOffBeach), dFdy(metresOffBeach));
  vec2 heightSteps = vec2(dFdx(overSeaLevel), dFdy(overSeaLevel));
  // On water that stands steep, by degrees from STEEP_ENOUGH: the lines that run up a wave's face, where the water is drawn
  // up it (drawn out up the water's height and fine along the shore); and long low creases laid out along the shore and out
  // from it, which the wave has pressed together up its face, leaning over to one side.
  vec2 faceRipplesSlope = vec2(0.0);
  vec2 onFace = vec2(directionFromCentre * FACE_RIPPLES_ROUND, distanceFromCentre + ripplesFurtherOut);
  vec2 onFaceStepX = dFdx(onFace);
  vec2 onFaceStepY = dFdy(onFace);
  if (steep > STEEP_ENOUGH.x) {
    vec4 faceLines = detailAt(
      vec2(directionFromCentre * FACE_LINES_ROUND, overSeaLevel * 0.05 + metresOffBeach * 0.01 - uTime * 0.012),
      vec2(alongShoreSteps.x * FACE_LINES_ROUND, heightSteps.x * 0.05 + offBeachSteps.x * 0.01),
      vec2(alongShoreSteps.y * FACE_LINES_ROUND, heightSteps.y * 0.05 + offBeachSteps.y * 0.01));
    float standsUp = smoothstep(STEEP_ENOUGH.x, STEEP_ENOUGH.y, steep);
    // (two of the reading's patterns together, so that no one spacing shows; and in stretches, by the broad
    // ripples' own pattern: FACE_LINES_BETWEEN)
    faceLine = (0.6 * faceLines.r + 0.4 * faceLines.g - 0.5) * awayFromSeam * standsUp
      * mix(FACE_LINES_BETWEEN, 1.0, smoothstep(0.38, 0.66, blotchesLarge));
    fallingStreak = mix(0.5, faceLines.a * 0.6 + faceLines.b * 0.4, standsUp);
    vec2 broadly = vec2(FACE_RIPPLES_LONG, 1.0) * FACE_RIPPLES_BROAD;
    vec2 finely = vec2(-FACE_RIPPLES_LONG, 1.0) * FACE_RIPPLES_FINE;
    vec2 leansBroad = vec2(0.0, FACE_RIPPLES_LEAN.x);
    vec2 leansFine = vec2(0.0, FACE_RIPPLES_LEAN.y);
    vec4 faceRipplesBroad = texture2DGradEXT(uRipples,
      ((onFace + leansBroad * onFace.x) * broadly).yx + rippleTime * vec2(0.021, 0.013),
      ((onFaceStepX + leansBroad * onFaceStepX.x) * broadly).yx, ((onFaceStepY + leansBroad * onFaceStepY.x) * broadly).yx);
    vec4 faceRipplesFine = texture2DGradEXT(uRipples,
      ((onFace + leansFine * onFace.x) * finely).yx + rippleTime * vec2(0.031, 0.047),
      ((onFaceStepX + leansFine * onFaceStepX.x) * finely).yx, ((onFaceStepY + leansFine * onFaceStepY.x) * finely).yx);
    vec2 outwards = xz / max(distanceFromCentre, 1e-3);
    vec2 creasedBroad = ripplesAt(faceRipplesBroad, ripplesTurned.x).yx * FACE_RIPPLES_STEEP.x;
    vec2 creasedFine = ripplesAt(faceRipplesFine, ripplesTurned.y).yx * vec2(-1.0, 1.0) * FACE_RIPPLES_STEEP.y;
    vec2 creased = creasedBroad + creasedFine;
    // (their slope along x and z)
    faceRipplesSlope = (outwards * creased.y
      + vec2(-outwards.y, outwards.x) * (FACE_RIPPLES_LONG * creased.x + dot(FACE_RIPPLES_LEAN, vec2(creasedBroad.y, creasedFine.y)))) * awayFromSeam
      * mix(FACE_RIPPLES_PATCHY.x, FACE_RIPPLES_PATCHY.y,
        smoothstep(0.35, 0.65, 0.5 * (blotchesLarge + blotchesMedium)));
  }
  #endif
  float ofLip = 0.0;
  float underLip = 0.0;
  float lipEdge = 0.0;
  float lipWhite = 0.0;
  float lipLit = 1.0;
  float lipGroove = 0.0;
  #ifdef WATER_IS_BREAKER
  // (The lip's lumps and grooves: they start from its tip and go with it.)
  float lipDrawnOut = LIP_THREADS_UNEVEN * noise(vec2(directionFromCentre * LIP_THREADS_UNEVEN_ROUND, 0.5));
  float downLip = vLip.y * mix(1.0, SHORE_LIP_CHANGES_SOONER, ofShore(metresOffBeach));
  vec3 onLip = vec3(directionFromCentre, downLip, lipDrawnOut);
  vec3 onLipStepX = dFdx(onLip);
  vec3 onLipStepY = dFdy(onLip);
  underLip = smoothstep(0.0, 1.0, -vLip.z) * awayFromSeam;
  if (isLip) {
    vec4 lipFine = detailOnLip(onLip, onLipStepX, onLipStepY,
      vec3(LIP_THREADS_ROUND.x, LIP_THREADS_LEAN.x, 2.0), vec3(0.0, LIP_THREADS_DOWN.x, 0.0), 0.0);
    vec4 lipBroad = detailOnLip(onLip, onLipStepX, onLipStepY,
      vec3(LIP_THREADS_ROUND.y, LIP_THREADS_LEAN.y, 1.0), vec3(0.0, LIP_THREADS_DOWN.y, 0.7), 0.4);
    vec4 lipLumps = billowsOnLip(onLip, onLipStepX, onLipStepY,
      vec3(LIP_LUMPS_ROUND.x, LIP_LUMPS_LEAN.x, 0.05), vec3(0.0, LIP_LUMPS_DOWN.x, 0.0), 0.0);
    vec4 lipFroth = billowsOnLip(onLip, onLipStepX, onLipStepY,
      vec3(LIP_LUMPS_ROUND.y, LIP_LUMPS_LEAN.y, 0.2), vec3(0.0, LIP_LUMPS_DOWN.y, 0.0), 0.37);
    vec4 lipStrands = detailOnLip(onLip, onLipStepX, onLipStepY,
      vec3(LIP_STRANDS_ROUND, LIP_STRANDS_LEAN, 0.35), vec3(0.0, LIP_STRANDS_DOWN, 0.0), 0.13);
    float lipStrand = 0.55 * lipStrands.b + 0.25 * lipBroad.b + 0.20 * lipFine.b;
    float lipOpenness = mix(0.55 * lipLumps.a + 0.45 * lipFroth.a, 1.7 * lipStrand - 0.25, LIP_IS_STRANDS);
    float lipLongest = 0.55 * detailOnLip(onLip, onLipStepX, onLipStepY,
      vec3(LIP_LONG_ROUND.x, LIP_STRANDS_LEAN, 1.7), vec3(0.0, LIP_LONG_DOWN.x, 0.0), 0.61).b
      + 0.45 * detailOnLip(onLip, onLipStepX, onLipStepY,
      vec3(LIP_LONG_ROUND.y, -LIP_STRANDS_LEAN, -1.1), vec3(0.0, LIP_LONG_DOWN.y, 0.0), 0.27).b;
    float underTheBend = smoothstep(LIP_TOP.x, LIP_TOP.y, vLip.x + mix(LIP_TOP_THREADS, SHORE_LIP_TOP_THREADS, ofShore(metresOffBeach)) * (lipLongest - 0.5)
      + mix(LIP_TOP_PATCHY, SHORE_LIP_TOP_PATCHY, ofShore(metresOffBeach)) * (0.5 * lipStrands.b + 0.5 * lipLumps.b - 0.5));
    // (and it whitens as it falls, from its edge back, in tatters: the wave model says how far, waveFoam)
    float lipTattered = mix(lipLongest, 0.5 * lipBroad.b + 0.5 * lipFine.b, smoothstep(0.1, 0.5, vLip.x));
    float lipWhitens = smoothstep(LIP_WHITENS.x, LIP_WHITENS.y,
      waveFoam + LIP_TATTERS.x * (lipOpenness - 0.6) + LIP_TATTERS.y * (lipTattered - 0.5));
    lipWhite = underTheBend * lipWhitens * mix(0.25, 1.0, smoothstep(LIP_GASHES.x, LIP_GASHES.y, lipOpenness));
    lipWhite *= mix(1.0, mix(SHORE_LIP_IS_GLASS, 1.0, smoothstep(0.45, 1.0, vLip.x)), ofShore(metresOffBeach));
    lipLit = clamp(0.6 + LIP_LUMPS_TILT * ((lipLumps.g - 0.5) + 0.8 * (lipFroth.g - 0.5))
      + LIP_FINE_LIT * (lipFine.r - 0.5) + 0.5 * (lipOpenness - 0.6) + LIP_STRANDS_LIT * (lipStrand - 0.5), 0.0, 1.0);
    ofLip = max(vLip.z, 0.0) * awayFromSeam;
    // (how long the lip hangs, in wave heights: the metres from its tip over the share of it that they are)
    float lipHangs = (vLip.y + 0.03 * vWaveAhead.y) / ((1.0 - vLip.x + 0.02) * max(vWaveAhead.y, 0.1));
    float lipEdgeHere = LIP_EDGE_DEEP * (0.25 + 1.5 * lipFroth.a * (0.4 + 1.2 * lipBroad.b));
    lipEdge = ofLip * (1.0 - smoothstep(0.3, 1.0, vLip.y / lipEdgeHere))
      * smoothstep(LIP_EDGE_FROM.x, LIP_EDGE_FROM.y, vLip.x + 0.3 * (lipFroth.a - 0.5))
      * smoothstep(LIP_EDGE_COMES.x, LIP_EDGE_COMES.y, lipHangs) * mix(0.55, 1.0, smoothstep(0.3, 0.6, lipOpenness));
    lipWhite = max(lipWhite, lipEdge);
    lipLit = max(lipLit, lipEdge);
    float tornBack = LIP_TORN * (0.6 * lipFroth.a + 0.4 * lipBroad.b) * vLip.w;
    if (vLip.w > 0.05 && vLip.x > 1.0 - tornBack) discard;
    lipGroove = (0.6 * (lipFine.r - 0.5) + 0.7 * (lipBroad.r - 0.5)) * ofLip * (1.0 - smoothstep(0.15, 0.6, vLip.x));
  }
  #endif
  // White water: the heap a landed lip throws up, while the breaker's mesh stands as one (`ofBore` 0), and the bore that
  // it sinks to, and that small waves are (1).
  vec2 massSlope = vec2(0.0);
  float massOpenness = 1.0;
  float whiteMass = 0.0;
  float heapGrain = 0.0;
  float massHeightsUp = 1.0;
  float ofBore = 0.0;
  #ifdef WATER_STANDS_STEEP
  // (how each bore changes from dot to dot, which has to be worked out before the branch)
  vec4 mainBoreStepX = dFdx(vMainBore);
  vec4 mainBoreStepY = dFdy(vMainBore);
  vec4 otherBoreStepX = dFdx(vOtherBore);
  vec4 otherBoreStepY = dFdy(vOtherBore);
  #ifdef WATER_IS_BREAKER
  vec2 alongMassSteps = vec2(dFdx(vWhiteMass.y), dFdy(vWhiteMass.y));
  #endif
  vec2 outwardsSteps = vec2(dFdx(distanceFromCentre), dFdy(distanceFromCentre));
  float boreHere = awayFromSeam * smoothstep(BORE_ENDS_OFF_BEACH.x, BORE_ENDS_OFF_BEACH.y, metresOffBeach);
  if (nearWhiteWater) {
    // (Of the two swells' bores this point goes with the whiter, dot by dot: where the one gives way to the other they are
    // as white as each other.)
    // (and where neither is likely to be, by the nearer crest: the froth at a wave's foot may reach there yet)
    // (Each has its own thickness, whichever this point goes with: by the chosen one's alone, the white of the other was cut
    // off in a line where the choice changed.)
    float crestsPlaceCounts = (1.0 - ofShore(metresOffBeach)) / distanceFromCentre;
    float mainThick = thicknessOfBore(vMainBore, directionFromCentre + crestsPlaceCounts * vMainBore.w);
    float otherThick = thicknessOfBore(vOtherBore, directionFromCentre + crestsPlaceCounts * vOtherBore.w);
    bool goesWithMain = mayBeWhite(vMainBore, mainThick) - NEARER_CREST_COUNTS * abs(vMainBore.y)
      >= mayBeWhite(vOtherBore, otherThick) - NEARER_CREST_COUNTS * abs(vOtherBore.y);
    float heapHeightsUp = 1.0;
    #ifdef WATER_IS_BREAKER
    goesWithMain = goesWithMain || vWhiteMass.x > 0.0;
    heapHeightsUp = vWhiteMass.z;
    #endif
    vec4 bore = goesWithMain ? vMainBore : vOtherBore;
    // (the puffs of the white mass, which stands out by the same picture on the breaker's mesh. How fast its place changes
    // from dot to dot is each bore's own: across the change from one to the other, it is neither's.)
    vec4 boreStepX = goesWithMain ? mainBoreStepX : otherBoreStepX;
    vec4 boreStepY = goesWithMain ? mainBoreStepY : otherBoreStepY;
    float isHeaped = 0.0;
    float alongSection = boreAlongSection(bore.y);
    vec2 alongSectionSteps = vec2(boreStepX.y, boreStepY.y) * (bore.y < 0.0 ? BORE_BILLOWS_DOWN_FRONT : 1.0);
    vec4 broadLace = vec4(0.5);
    vec4 itsBends;
    if (metresOffBeach < SHORE_LUMPS_WITHIN + 0.5 * SHORE_LUMPS_STRAY) broadLace = broadLaceAt(laceFrom, laceStepX, laceStepY, itsBends);
    bool isByShore = metresOffBeach + SHORE_LUMPS_STRAY * (broadLace.b - 0.5) < SHORE_LUMPS_WITHIN;
    #ifdef WATER_IS_BREAKER
    // (On the shore only while its heap stands, and it goes over to the other measure patch by patch as that sinks: once it
    // is a bore the metres from its crest are as crumpled as they are for the sea's mesh, below, and each frame drew
    // the white at a wader's feet as other streaks.)
    if (goesWithMain && (!isByShore || vWhiteMass.x > HEAP_LAID_BY_CREST * broadLace.a)) {
      alongSection = vWhiteMass.y;
      alongSectionSteps = alongMassSteps;
      isHeaped = 1.0;
    }
    #endif
    // (By how far they are behind the crest, the lumps on the shore were smeared into rows of strokes: that is told by the
    // seconds since the crest and the wave's speed here, and close to the beach the one falls as the other grows. By
    // the metres off the beach alone, which the water carries with it, they are drawn out where it surges in; and by their
    // place alone, down the face where it leans over its foot. So they go by half of each.)
    // (The other swell's go by their place out on the reef as well, by their distance from the centre. It wraps round the
    // reef's points, and there its crests run in towards that centre: told apart by their direction from it, their lumps
    // were drawn out along them.)
    bool laidByPlace = isHeaped < 0.5 && (isByShore || !goesWithMain);
    if (laidByPlace) {
      alongSection = (isByShore ? 0.5 * (metresOffBeach + distanceFromCentre) : distanceFromCentre) + SHORE_LUMPS_RUN_IN * uTime;
      alongSectionSteps = isByShore ? 0.5 * (offBeachSteps + outwardsSteps) : outwardsSteps;
    }
    // (A small wave's front falls as far as it runs, and by its run alone the billows were drawn out down it into strokes:
    // there they are told by its height as well.)
    float downItsFront = ofShore(metresOffBeach) * (1.0 - isHeaped) * (1.0 - smoothstep(-SHORE_CREST_ROUND, SHORE_CREST_ROUND, bore.y));
    alongSection += downItsFront * (vWaterPosition.y - SHORE_CREST_STANDS * bore.z);
    alongSectionSteps += downItsFront * heightSteps;
    // (The billows go a whole number of times round the atoll, and so are drawn together along the shore, nearer to
    // its centre than where the waves break: drawn together as much the other way, a small wave there has small lumps.
    // They were strokes down its front.)
    // (Where they are laid by their place, by one number for all: that place has the time in it, and is hundreds of
    // metres. Times a number that falls a little with every metre out, it stood still.)
    float drawnTogether = laidByPlace ? (isByShore ? BILLOWS_TRUE_AT / SHORE_LIES_AT : 1.0)
      : ofShore(metresOffBeach) * (1.0 - isHeaped) * (BILLOWS_TRUE_AT / distanceFromCentre - 1.0) + 1.0;
    alongSection *= drawnTogether;
    alongSectionSteps *= drawnTogether;
    // (nor by its nearest place on its crest: those on the shore come in square to it, and where two cross that leaps)
    float alongToCrest = laidByPlace ? 0.0 : 1.0 - ofShore(metresOffBeach) * (1.0 - isHeaped);
    float directionOfCrest = directionFromCentre + alongToCrest * bore.w / distanceFromCentre;
    vec2 onBillows = billowsPlace(directionOfCrest, alongSection);
    vec2 onBillowsStepX = vec2((alongShoreSteps.x + alongToCrest * boreStepX.w / distanceFromCentre) * BILLOWS_ROUND,
      alongSectionSteps.x / BILLOWS_SPAN);
    vec2 onBillowsStepY = vec2((alongShoreSteps.y + alongToCrest * boreStepY.w / distanceFromCentre) * BILLOWS_ROUND,
      alongSectionSteps.y / BILLOWS_SPAN);
    // (the shore's small waves have small lumps, as the breaker's mesh there stands out by them)
    float finer = mix(1.0, SHORE_LUMPS_FINER, step(0.5, ofShore(metresOffBeach)));
    onBillows *= finer;
    onBillowsStepX *= finer;
    onBillowsStepY *= finer;
    #ifdef WATER_IS_BREAKER
    float heaped = clamp(vWhiteMass.x, 0.0, 1.0) * awayFromSeam;
    // (Where a shore wave begins to whiten, and where its white ends, it is threads and holes: whole from the first, each
    // patch was a sticker with square ends.)
    if (ofShore(metresOffBeach) > 0.0) {
      float frothHere = 0.6 * smallLaceAt(laceFrom, laceStepX, laceStepY).a + 0.4 * fineLaceAt(laceFrom, laceStepX, laceStepY).a;
      heaped = mix(heaped, smoothstep(0.0, 0.3, heaped - SHORE_WHITE_BEGINS_TORN * (1.0 - heaped) * (1.0 - frothHere)),
        ofShore(metresOffBeach));
    }
    #else
    float heaped = 0.0;
    #endif
    vec4 massPuffs = texture2DGradEXT(uBillows, onBillows, onBillowsStepX, onBillowsStepY);
    vec4 massFroth = texture2DGradEXT(uBillows, onBillows * MASS_FROTH_FINER + vec2(0.37, uTime * 0.11),
      onBillowsStepX * MASS_FROTH_FINER, onBillowsStepY * MASS_FROTH_FINER);
    vec4 massGrain = texture2DGradEXT(uBillows, onBillows * MASS_GRAIN_FINER + vec2(uTime * 0.05, 0.61),
      onBillowsStepX * MASS_GRAIN_FINER, onBillowsStepY * MASS_GRAIN_FINER);
    // (Its foot is broken up by the pattern of its own froth: a smooth hem, it had a rim of clear water before it; and by the
    // foam on the water, which is laid from above, it had a row of teeth wherever it stands upright.)
    float footBroken = HEAP_FOOT_BROKEN * (0.6 * massFroth.a + 0.4 * massGrain.a - 0.55) * (1.0 - heaped)
      * smoothstep(0.0, 0.12, heaped);
    // (From the crest, and not by where the pattern is read: where that goes over from the one measure to the other it leaps by
    // hundreds of metres, and a sinking wave's white was cut off there at once, in notches.)
    #ifdef WATER_IS_BREAKER
    float metresBehindCrest = vWhiteMass.y;
    #else
    float metresBehindCrest = alongSection;
    #endif
    float upToTheCrest = 1.0 - smoothstep(0.2, 1.2, metresBehindCrest);
    heaped = mix(heaped, smoothstep(HEAP_WHITE_FROM.x, HEAP_WHITE_FROM.y, heaped + footBroken),
      upToTheCrest * (1.0 - smoothstep(0.7, 1.0, heaped)));
    float footLumps = 0.5 * massPuffs.a + 0.3 * massFroth.a + 0.2 * massGrain.a;
    float gapReaches = HEAP_FOOT_GAPS * (1.0 - smoothstep(HEAP_FOOT_LUMPS.x, HEAP_FOOT_LUMPS.y, footLumps));
    heaped *= mix(1.0, smoothstep(0.0, HEAP_FOOT_GAPS_SOFT, heapHeightsUp - gapReaches), upToTheCrest);
    ofBore = 1.0 - heaped;
    // (and the last of any wave, as it runs out of water at the beach)
    float runsOut = 1.0 - smoothstep(SHORE_RUNS_OUT.x, SHORE_RUNS_OUT.y, metresOffBeach);
    // (and one that has only begun to break: solid, its white lay on the reef as a slab with no wave under it)
    float isWhole = boreHoldsTogether(bore, metresOffBeach) * smoothstep(BORE_IS_WHOLE.x, BORE_IS_WHOLE.y, bore.x);
    float torn = max(1.0 - isWhole, runsOut) * ofBore;
    float hasBillows = max(heaped, smoothstep(BORE_HAS_BILLOWS.x, BORE_HAS_BILLOWS.y, bore.z));
    // (the slope of the heap: along the shore, and along the cross-section)
    massSlope = ((massPuffs.rg - 0.5) * hasBillows * MASS_BILLOWS_TILT + (massFroth.rg - 0.5) * mix(1.0, MASS_FROTH_TILT, hasBillows)
      + (massGrain.rg - 0.5) * (mix(BORE_GRAIN_TILT, MASS_GRAIN_TILT, hasBillows) + SHORE_WAVE_GRAIN * torn))
      * (2.0 * BILLOWS_STEEPEST * MASS_PUFFS_TILT / BILLOWS_SPAN) * mix(BORE_TILT, 1.0, hasBillows);
    massOpenness = mix(0.6 * massFroth.a + 0.4 * massGrain.a,
      0.45 * massPuffs.a + 0.30 * massFroth.a + 0.25 * massGrain.a, hasBillows);
    float boreBulge = mix(BORE_BULGES.x, BORE_BULGES.y, hasBillows) * (massPuffs.a - 0.5)
      + mix(BORE_FROTH_BULGES.x, BORE_FROTH_BULGES.y, hasBillows) * (massFroth.a - 0.5);
    boreBulge *= mix(1.0, SHORE_WAVE_BULGES, torn);
    // (Both bores are asked, with the lumps of the one this point goes with: by that one alone, the other's edge was cut off
    // in a line where the point went over to it.)
    float mainWhite = whiteOfBore(vMainBore, boreBulge, mainThick);
    float otherWhite = whiteOfBore(vOtherBore, boreBulge, otherThick);
    float boreWhite = boreHere * max(mainWhite, otherWhite);
    // (From here on it goes with the one that is white here, passing over by degrees.)
    float withMain = smoothstep(-0.4, 0.4, mainWhite - otherWhite);
    bore = mix(vOtherBore, vMainBore, withMain);
    float boreThick = mix(otherThick, mainThick, withMain);
    boreBulge *= boreHasSpread(bore);
    boreThick *= boreHasSpread(bore);
    float boreFoot = boreFootAhead(bore);
    float behindFoot = bore.y + boreFoot + boreBulge + BORE_UNEVEN * boreThick;
    // (A small wave on the shore has little white water in it, and is torn: whole along its crest, with gaps down its
    // front, where the clear water shows, and lace behind.)
    float fromTheCrest = bore.y < 0.0 ? -bore.y / boreFoot : bore.y / (2.0 * boreHeapedBehind(bore));
    float whiteLeft = max(mainWhite, otherWhite);
    float gapsBelow = mix(SHORE_WAVE_GAPS.x, SHORE_WAVE_GAPS.y, clamp(fromTheCrest, 0.0, 1.0)) + SHORE_WAVE_GAPS_AT_LAST * max(1.0 - whiteLeft, runsOut);
    // (The coarse lumps have a say in it: from a little way off the fine ones are blurred to one even white, and a small
    // bore on the reef was a solid spindle.)
    float gaps = smoothstep(-0.13, 0.11, 0.45 * massPuffs.a + 0.30 * massFroth.a + 0.25 * massGrain.a - gapsBelow
      - REEF_SMALL_BORE_GAPS * (1.0 - ofShore(metresOffBeach)));
    boreWhite = mix(boreWhite, boreHere * smoothstep(0.0, 0.35, whiteLeft) * gaps, torn);
    boreWhite *= mix(SMALL_BORE_IS_THIN, 1.0, boreHoldsTogether(bore, metresOffBeach));
    // (And the heap of a shore wave is no deeper than a hand behind its crest, and opens into lace there: as solid as the
    // reef's, it was a white sheet to an eye behind it.)
    float behindCrest = ofShore(metresOffBeach) * smoothstep(SHORE_HEAP_OPENS.x, SHORE_HEAP_OPENS.y, metresBehindCrest);
    float opensBy = SHORE_WAVE_GAPS.y + SHORE_HEAP_OPENS_BY * behindCrest;
    heaped *= mix(1.0, smoothstep(-0.13, 0.11, 0.55 * massFroth.a + 0.45 * massGrain.a - opensBy), behindCrest);
    whiteMass = max(heaped, boreWhite);
    heapGrain = HEAP_GRAIN_SHADES * (0.6 * massGrain.a + 0.4 * massFroth.a - 0.5) * (heaped * (1.0 + SHORE_HEAP_HOLLOWS * behindCrest) + SHORE_WAVE_HOLLOWS * torn)
      - SHORE_WAVE_DIMMER * max(torn, heaped * ofShore(metresOffBeach));
    heapGrain += SHORE_HEAP_FOOT_LIT * heaped * ofShore(metresOffBeach) * (1.0 - smoothstep(0.0, SHORE_HEAP_FOOT_TO, heapHeightsUp));
    massHeightsUp = mix(smoothstep(-0.35, boreFoot + 0.2, behindFoot), heapHeightsUp, heaped);
    // (Ahead of its crest there is nothing but that: in the lace of the foam that lies on the sea, which the bore is just
    // now taking along, its foot was drawn out into teeth.)
    waveFoam = mix(waveFoam, max(whiteMass, foamLyingHere), aheadOfBore(bore, boreHere) * ofBore);
    // (And whatever is white is foam: where the wave model had none yet, it was bare dark water. On the shore a small wave ran up
    // the beach with a blue front, and at the foot of the reef's white water there was a row of black teeth.)
    waveFoam = max(waveFoam, whiteMass);
  } else {
    // (as above, where neither bore is the whiter)
    waveFoam = mix(waveFoam, foamLyingHere, aheadOfBore(0.5 * (vMainBore + vOtherBore), boreHere));
  }
  #endif

  // Where the white water is solid nothing shows of what the water mirrors, nor of what is under it, and neither is worked
  // out there. (Only where the foam below is sure to cover it. Asked of the white mass alone, dots at its edge that carry no
  // foam yet were bare water with no floor behind it: a teal fringe between the white and the reef.)
  bool isAllWhite = whiteMass > SOLID_WHITE.y && waveFoam * whiteMass > FOAM_COVERS_FROM
    && waterDepth > 0.05 && metresOffBeach > SCALLOPS_REACH + 1.5;

  // ---- The wind on the water ----

  // How much of the ripples is too fine to be drawn here, 0 to 1: they are as steep at every length, from RIPPLES_FINEST
  // metres up, so it goes by how many times that a dot of the screen is across.
  float dotAcross = dotOfSeaAcross(pixelStepX, pixelStepY);
  float ripplesUndrawn = clamp(log2(max(2.0 * dotAcross / RIPPLES_FINEST, 1.0)) / RIPPLES_OCTAVES, 0.0, 1.0);

  // Sheltered water (shallows, close to the beach, the lagoon) carries only small ripples.
  float deepEnough = 0.35 + 0.65 * smoothstep(0.0, 2.0, waterDepth);
  float offTheBeach = mix(0.55, 1.0, clamp(reefDistance / DROP_OFF_BEGINS, 0.0, 1.0));
  float rippleExposure = deepEnough * mix(offTheBeach, RIPPLES_IN_LAGOON, inLagoon);
  // (and the longest are raised only out where the wind has had the whole sea to raise them on)
  float openToWind = smoothstep(FORE_REEF_BEGINS, FORE_REEF_BEGINS + 40.0, reefDistance) * (1.0 - inLagoon);
  // The wind does not ruffle the water evenly: gusts roughen and darken it in patches, and between them lie slicks,
  // glassy and paler, that mirror the sky - most of all on sheltered water. The slow reading, mixed with the 37 m
  // one.
  float slick = smoothstep(LULLS_FROM.x, LULLS_FROM.y, windPatches * 0.65 + blotchesLarge * 0.35) * (0.62 + 0.15 * inLagoon);
  // (a light air leaves wide slicks, a calm is one great slick, a fresh breeze leaves few)
  float windOverUsual = uWind / USUAL_WIND;
  float lightAir = smoothstep(0.0, 0.5, windOverUsual);
  slick = clamp(slick * max(1.9 - 0.9 * windOverUsual, 0.0) + 1.0 - lightAir, 0.0, 1.0);
  // (gusts come and go in patches)
  float gust = (0.6 + 0.8 * blotchesLarge) * (1.0 - SMOOTH_IN_LULLS * slick);

  // (Sheltered water has none of the long ripples, but most of the middling ones, a stride or two long: it is
  // those that show a few metres out and beyond, each drawn out level by the view into a streak of sky or a
  // window to the floor. The small ones are too fine to be made out there, and without the middling ones
  // sheltered water was a smooth sheet from ten metres out.)
  // (Far off each long wave carries all the shorter ones, too fine to draw there, steeper on its front than on its back: the
  // eye takes them together for the long one's own steepness, and sees dark dashes almost to the horizon.)
  float longRipplesSteep = LONG_RIPPLES_STEEP * mix(1.0, LONG_RIPPLES_UNDER_CHOP, ofChop)
    * (1.0 + LONG_RIPPLES_SHOW * smoothstep(LONG_RIPPLES_SHOW_FROM.x, LONG_RIPPLES_SHOW_FROM.y, cameraDistance));
  float freshWind = max(windOverUsual - 1.0, 0.0);
  vec2 largeRipples = (largeSlope * RIPPLES_STEEP.x * (1.0 + LARGE_RIPPLES_BY_FRESH_WIND * freshWind) + longSlope * longRipplesSteep * openToWind) * rippleExposure;
  float inGroup = smoothstep(GROUPS_FROM.x, GROUPS_FROM.y, blotchesMedium);
  vec2 mediumRipples = mediumSlope * RIPPLES_STEEP.y * mix(MIDDLING_IN_GROUPS.x, MIDDLING_IN_GROUPS.y, inGroup)
    * mix(MIDDLING_RIPPLES_IN_SHELTER, 1.0, rippleExposure);
  float ridesOn = 1.0 + dot(RIPPLES_RIDE, vec3(vec2(ripplesMedium.z, ripplesLarge.z) / RIPPLES_TYPICAL_HEIGHT, chopStands));
  vec2 smallRipples = smallSlope * RIPPLES_STEEP.z * mix(SMALL_BETWEEN_GROUPS.x, SMALL_BETWEEN_GROUPS.y, inGroup)
    * (0.70 + 0.30 * rippleExposure) * gust
    * clamp(ridesOn, RIPPLES_RIDE_WITHIN.x, RIPPLES_RIDE_WITHIN.y);
  // The wind ruffles the surface (windOverUsual = 1 in the island's usual breeze): none of it in a calm - the water
  // is glass - and more than usual when it blows fresh. The swell below is not the wind's and stays.
  // (A light air ruffles it nearly as steeply as a breeze does, only in smaller ripples: the steepness of a real
  // sea's ripples grows as the square root of the wind. Growing with the wind itself, a light air left the lagoon
  // a smooth sheet a few metres out, where the photos show it ruffled all over.)
  float ruffling = windOverUsual < 1.0
    ? pow(max(windOverUsual, 1e-4), RUFFLES_BY_WIND) : 1.0 + RUFFLES_BY_FRESH_WIND * (windOverUsual - 1.0);
  // (But water is never quite still: with no wind at all the broad ripples are left, low and slow, and the sky
  // lies in the water in long lazy shapes.)
  // (And the small ripples are never steeper than SMALL_RIPPLES_STEEPEST times the usual: in a gale it is the
  // waves that grow, not the ripples on them.)
  // (With the wake of whoever is wading or swimming here: its crests mirror the sky and bend what is under them
  // as the broad ripples do, and between its two arms the small ripples are so much the steeper: crinkled.)
  #ifdef WATER_ON_A_PLAIN_DAY
  const vec4 wake = vec4(0.0);
  #else
  vec4 wake = wakeAt(xz);
  #endif
  vec2 broadRipplesSlope = (largeRipples + mediumRipples) * max(ruffling, NEVER_QUITE_STILL) + wake.xy;
  vec2 smallRipplesSlope = smallRipples * min(ruffling, SMALL_RIPPLES_STEEPEST) * (1.0 + WAKE_CRINKLES * wake.w);
  vec2 surfaceSlope = broadRipplesSlope + smallRipplesSlope;

  // ---- Swell lines ----

  // Out beyond the reef the sea rolls in as long low lines. Out there they are not modelled, only shaded - each line
  // tilts the surface a little towards the island on its face and away on its back, which is what makes swell show
  // as dark and light bands. The shading takes over where the modelled waves fade out, past the drop-off, and fades
  // away far out. First the swells that break on the reef (waves.glsl), before they have grown, by the wave model's
  // own clock; then, further out, shorter lines of the open sea's own, as rings round the island. All are wobbled a
  // little far out so that the lines are not ruled.
  // (+1 on a line's face, -1 on its back)
  float swellLineSide = 0.0;
  // (The two meshes the waves move end short of there: they are compiled without this.)
  #ifndef WATER_STANDS_STEEP
  float swellMetresOffshore = mix(metresOffBeach, distanceFromCentre - oceanShoreRadius, IS_FLAT_SHEET);
  float swellAlongReef = alongReefBy(swellMetresOffshore, reefsShare);
  float pastModelledWaves = smoothstep(WAVE_MESH_FADES_FROM, WAVE_MESH_ENDS, swellAlongReef);
  float notFarOut = 1.0 - smoothstep(WAVE_MESH_ENDS + 150.0, WAVE_MESH_ENDS + 470.0, swellAlongReef);
  // (Nor where a line is thinner than a few dots of the screen: from high up they were a dark hatching under the horizon.)
  notFarOut *= 1.0 - smoothstep(SWELL_LINES_TOO_THIN.x, SWELL_LINES_TOO_THIN.y, max(length(pixelStepX), length(pixelStepY)));
  // (strongest on the side the swell comes from, the south; faint in the atoll's lee)
  // (the sine of the direction from the centre is how far south this lies, over how far out)
  float facingSwell = 0.28 + 0.72 * smoothstep(-0.4, 0.8, xz.y / max(distanceFromCentre, 1e-3));
  float wavesOn = abs(uDebugMode - 1.0) < 0.5 ? 0.0 : 1.0;
  float swellLines = pastModelledWaves * notFarOut * facingSwell * (1.0 - inLagoon)
    * wavesOn;
  if (swellLines > 0.003) {
    float swellWobble = (blotchesLarge - 0.5) * 1.6 * smoothstep(WAVE_MESH_ENDS, WAVE_MESH_ENDS + 55.0, swellAlongReef);
    // (the picture has no mipmaps, so it may be read inside this branch)
    vec4 seaFloorHere = texture2D(uSeaFloor, xz / SEA_PICTURE_SPAN + 0.5);
    vec2 modelledTilt = MODELLED_SWELL;
    // (the open sea's lines keep a clock of their own: the further out, the earlier, coming in at 4.95 m/s)
    float swellTime = uTime + 16.749 + (swellMetresOffshore - 40.0) / 4.95;
    float beyondTheMesh = smoothstep(WAVE_MESH_ENDS, WAVE_MESH_ENDS + 75.0, swellAlongReef);
    float trainSlopes = (WATER_SWELL) * beyondTheMesh;
    float longSwellGrows = smoothstep(WAVE_MESH_ENDS, WAVE_MESH_ENDS + 75.0, swellAlongReef);
    float longSwellHeight = 0.55 + 0.45 * sin(uTime * 0.07 + directionFromCentre * 3.0);
    float longSwellSlope = LONG_SWELL_SLOPE * longSwellGrows * longSwellHeight
      * cos(0.70 * swellTime + 4.0 * directionFromCentre + 1.3 + swellWobble);
    // (uneven along each line: higher here, lower there)
    float unevenAlongLine = swellLines * (0.8 + 0.6 * blotchesLarge);
    vec2 swellTilt = (normalize(xz) * (trainSlopes + longSwellSlope) + modelledTilt) * unevenAlongLine;
    surfaceSlope += swellTilt * 1.4;
    swellLineSide = clamp(dot(swellTilt, normalize(xz)) * 4.5, -1.0, 1.0);
  }
  #endif

  #ifdef WATER_STOPS_AFTER_RIPPLES
  gl_FragColor = vec4(waterBodyColour(waterDepth * colouredAsDeep, 1.0, vec3(0.0))
    + vec3(surfaceSlope, slick * 0.2 + swellLineSide * 0.1) * 0.5, 0.9);
  return;
  #endif

  // ---- What the surface mirrors ----

  // How the swell shows from afar, as dark lines coming in: it tilts the water by a few hundredths only, but every
  // ripple riding on it is steeper on its front and lower on its back, and the eye takes them all together for the
  // water's tilt. So for what the surface mirrors, the far swell is steeper than it stands.
  float swellSteeper = SWELL_SHOWS * smoothstep(SWELL_SHOWS_FROM.x, SWELL_SHOWS_FROM.y, cameraDistance)
    * (1.0 - smoothstep(0.01, 0.08, 1.0 - waveNormal.y));
  vec3 shownNormal = normalize(vec3(waveNormal.x, 0.0, waveNormal.z) * (1.0 + swellSteeper) + vec3(0.0, waveNormal.y, 0.0));
  // On steep water - a wave's face, the lip - they are joined by fine lines running up the face, which tilt it to one
  // side and the other along the wave's length.
  vec2 alongWave = vec2(-waveNormal.z, waveNormal.x) / max(length(waveNormal.xz), 1e-3);
  float seasRipplesLeft = mix(1.0, SEA_RIPPLES_LEFT_ON_FACES,
    smoothstep(RIPPLES_STRETCHED_FROM.x, RIPPLES_STRETCHED_FROM.y, length(waveNormal.xz) / max(abs(waveNormal.y), 0.05)));
  vec2 ripplesOnSlope = surfaceSlope * seasRipplesLeft - alongWave * faceLine * FACE_LINES_TILT * steep;
  ripplesOnSlope += vec2(-xz.y, xz.x) / max(distanceFromCentre, 1e-3) * lipGroove * LIP_GROOVES;
  float isFace = 0.0;
  float onShore = 0.0;
  #ifdef WATER_STANDS_STEEP
  onShore = ofShore(metresOffBeach);
  isFace = smoothstep(FACE_RIPPLES_FROM.x, FACE_RIPPLES_FROM.y, steep);
  ripplesOnSlope += faceRipplesSlope * mix(1.0, SHORE_FACE_RIPPLES, onShore) * isFace * mix(FACE_RIPPLES_IN_A_CALM, 1.0, min(ruffling, 1.0));
  #endif
  vec3 rippleTiltsBy = vec3(-ripplesOnSlope.x, 0.0, -ripplesOnSlope.y);
  float shadedByRipples = 0.0;
  #ifdef WATER_STANDS_STEEP
  // (A ripple tilts the surface it lies on: on a steep face, up and down as much as to and fro.)
  float leansBy = length(waveNormal.xz);
  vec2 downhill = waveNormal.xz / max(leansBy, 1e-3);
  float ripplesUpFace = dot(ripplesOnSlope, downhill);
  vec3 downTheFace = vec3(downhill.x * waveNormal.y, -leansBy, downhill.y * waveNormal.y);
  vec3 tiltsOnFace = -(vec3(alongWave.x, 0.0, alongWave.y) * dot(ripplesOnSlope, alongWave) + downTheFace * ripplesUpFace);
  rippleTiltsBy = mix(rippleTiltsBy, tiltsOnFace, smoothstep(0.05, 0.2, leansBy));
  shadedByRipples = ripplesUpFace * smoothstep(0.1, 0.5, steep);
  #endif
  vec3 normal = normalize(shownNormal + rippleTiltsBy);
  // (A ripple whose far side is out of the eye's sight is not seen: what is seen there is the next one's brow, all but edge on.
  // Turned round to face the eye, as the underside of a lip is, such dots mirrored anything: dark specks in rows.)
  bool isUnderside = isUndersideOfLip(shownNormal, towardsCamera);
  if (isUnderside) {
    if (dot(normal, towardsCamera) < 0.0) normal = -normal;
  } else {
    normal = normalize(normal + towardsCamera * max(EDGE_ON - dot(normal, towardsCamera), 0.0));
  }
  // The mirror goes by every ripple: its near side, turned to the eye, is a window into the water, and its far
  // side, turned away, a streak of sky. So clear water does not end at a line where the mirror begins: the streaks
  // of sky start a few metres out, few and far between, and crowd together with distance, as in the photos. (Far
  // off, where a ripple is smaller than a dot of the picture, the texture's own blurring runs them together.)
  float flatTurnedToEye = dot(shownNormal, towardsCamera);
  float lookedAlong = 1.0 - clamp(isUnderside ? -flatTurnedToEye : flatTurnedToEye, 0.0, 1.0);
  // How much sky the surface mirrors. A real sea is too rough to be a perfect mirror even at the horizon.
  // (A ripple's far side takes up less of the eye's view than its near side does, the less the nearer it is to
  // edge on: so it counts as no more edge on than FAR_SIDES_EDGE_ON has it. Without this, water looked along from the
  // beach was all far sides, and all mirror.)
  float flatFacesEye = 1.0 - lookedAlong;
  float rippleFacesEye = clamp(dot(normal, towardsCamera), 0.0, 1.0);
  // (And the front of a small swell, looked down on from behind it: most of it is hidden by its own crest. Mirroring as
  // the sliver that was drawn of it did, edge on, it was a thin violet line along every swell over the shallows.)
  float edgeOnAtMost = max(flatFacesEye * FAR_SIDES_EDGE_ON, towardsCamera.y * SLOPES_EDGE_ON);
  // (By degrees, over deep water: the further a ripple is turned from the eye the more of the sky it mirrors, and its near
  // side passes into its far side without an edge. All far sides alike, a breeze was flat blue plates with cut edges. Over
  // clear shallows, where the floor shows between the ripples, the grades between the two sides were a milky veil, and there
  // are none: only the far sides differ, each by its own turn. All alike, they were scraps of blue paper on the reef.)
  float byDegrees = smoothstep(MIRROR_GRADED_FROM_DEPTH.x, MIRROR_GRADED_FROM_DEPTH.y, waterDepth);
  float turnedToEye = dot(normal, towardsCamera);
  float turnedInShallows = clamp(turnedToEye / (SHALLOWS_GRADED_OVER * max(flatFacesEye, 0.1)), -1.0, 1.0);
  edgeOnAtMost *= 1.0 + mix(turnedInShallows * (turnedInShallows < 0.0 ? SHALLOWS_GRADED.x : SHALLOWS_GRADED.y),
    FAR_SIDES_GRADED * clamp(turnedToEye / FAR_SIDES_GRADED_OVER, -1.0, 0.25), byDegrees);
  float lowSun = 1.0 - smoothstep(LOW_SUN.x, LOW_SUN.y, uSunDirection.y);
  float passesOver = max(mix(NEAR_TO_FAR_SIDE, NEAR_TO_FAR_SIDE_LOW_SUN, lowSun) * byDegrees, 1e-3);
  float isNearSide = clamp(0.5 + 0.5 * (rippleFacesEye - edgeOnAtMost) / passesOver, 0.0, 1.0);
  float facesEye = mix(edgeOnAtMost, rippleFacesEye, isNearSide) + passesOver * isNearSide * (1.0 - isNearSide);
  // (RIPPLES_SLOPES_SQUARED, above: rougher in a gust's patch, smoother in a slick; in broad patches the size
  // of the gusts themselves, the 37 m reading and the slow one together, so that neither's repeat shows)
  float ruffled = (1.0 - slick) * (0.2 + 1.5 * blotchesLarge * (0.5 + windPatches));
  // (and only as rough as what is not drawn: the rest is in the normal)
  float slopesSquared = (RIPPLES_SLOPES_SQUARED.x
    + RIPPLES_SLOPES_SQUARED.y * uWind * min(ROUGH_IN_GUSTS.x + ROUGH_IN_GUSTS.y * ruffled, 2.0))
    * mix(NEVER_DRAWN, 1.0, ripplesUndrawn);
  float metSquarely = min(sqrt(facesEye * facesEye + ROUGH_LOOKS_SQUARER * slopesSquared), 1.0);
  float fresnel = MIRRORED_SQUARE_ON_FROM_ABOVE
    + (1.0 - MIRRORED_SQUARE_ON_FROM_ABOVE) * (1.0 - metSquarely) * exp(-MIRROR_FALLS_OFF * metSquarely);
  // (A ray mirrored a little way down into the water, off a ripple, is turned back up to the sky. One mirrored well
  // down - under a lip, or off a face seen from above - meets the sea: there the surface mirrors water like itself.)
  vec3 mirrored = reflect(-towardsCamera, normal);
  // (Not off a ripple on level water, however low its far side sends the eye's line: that meets the next ripple, and most of
  // it goes up to the sky from there. Taken for the sea's own colour, such dots were dark specks over the pale reef flat.)
  float mirrorsTheSea = smoothstep(0.15, 0.5, -mirrored.y) * smoothstep(0.04, 0.20, steep);
  // (Nor does the underside of a lip have any sky before it.)
  mirrorsTheSea = max(mirrorsTheSea, smoothstep(0.0, 0.2, -waveNormal.y));
  float farSidesMirror = mix(1.0, towardsCamera.y * FAR_SIDES_MIRROR_LOW, byDegrees);
  mirrored.y = min(abs(mirrored.y), mix(farSidesMirror, 1.0, isNearSide)) + 0.02;
  mirrored = normalize(mirrored);
  // (The clouds are looked for by the broad ripples alone. Each small ripple mirrors its own bit of sky, and where
  // that bit was now a white cloud and now the blue beside it, a breeze was a speckle of white dashes: the eye
  // sees the small ripples' clouds run together.)
  vec2 broadSlope = ripplesOnSlope - smallRipplesSlope * seasRipplesLeft;
  vec3 cloudsMirrored = reflect(-towardsCamera, normalize(waveNormal + vec3(-broadSlope.x, 0.0, -broadSlope.y)));
  cloudsMirrored.y = abs(cloudsMirrored.y) + 0.02;
  cloudsMirrored = normalize(cloudsMirrored);
  // (Ruffled water mirrors the sky from higher up, where it is bluer: gust patches read darker than the slicks.
  // And no water is so smooth that it mirrors the very foot of the sky, which is nearly white: without the first
  // number the sea far off is a pale sheet, where a real one is a deeper blue than the sky above it.)
  // (And in any wind each ripple carries finer ones, too small to draw, which turn its mirror up the sky: so a
  // streak of sky on clear water is the deep blue of the sky a third of the way up, darker than the sunlit
  // shallows it lies on. Mirroring the sky's pale foot, the streaks were there but could not be seen.)
  float ruffledLooksHigher = MIRRORS_FROM_HIGHER.x + MIRRORS_FROM_HIGHER.y * lightAir
    + (1.0 - slick) * (0.12 + 0.14 * max(windOverUsual - 1.0, 0.0));
  ruffledLooksHigher *= mix(NEVER_DRAWN, 1.0, ripplesUndrawn) * (1.0 - LOW_SUN_MIRRORS_LOWER * lowSun);
  ruffledLooksHigher *= mix(SHALLOWS_MIRROR_LOWER, 1.0, byDegrees);
  // (The sky's own colours, as the sky dome draws them (sky/sky-gradient.glsl): at golden hour and in the evening
  // the sea takes the sky's warmth, its fire towards the sun and its mauve away from it. And the sun's broad glow
  // in the sky round it, which lies on the water under a low sun as a wide pale path.)
  vec3 skyMirrored = skyGradient(normalize(mirrored.xz + 1e-5), clamp(mirrored.y + ruffledLooksHigher, 0.0, 1.0));
  skyMirrored += uSunColour * sunsBroadGlow(sqrt(max(0.0, 2.0 - 2.0 * dot(mirrored, uSunDirection)))) * sunShows;
  // (The clouds run together where the ripples, or a dot of the picture, sweep the mirror across them: they are read
  // from a copy as soft as that is broad. From the sharp picture every ripple drew the clouds' outlines small, as
  // hairlines on a wave's face and swirls like wood's grain on glassy water.)
  float mirrorSweeps = max(length(dFdx(cloudsMirrored)), length(dFdy(cloudsMirrored)))
    + CLOUDS_RUN_TOGETHER * sqrt(slopesSquared);
  float cloudCopy = log2(max(mirrorSweeps * float(textureSize(uSkyPictureFrom, 0).x) / FULL_TURN, 1.0));
  skyMirrored = skyInWater(skyMirrored, NIGHT);
  if (fresnel > 0.05 && !isAllWhite) {
    // The clouds, mirrored: the same sky pictures the sky shows, looked up in the mirrored direction. The sky
    // slides each picture by how far the clouds have drifted since it was drawn (sky.frag.glsl); here that is
    // left out. The mirrored clouds lag by a degree or two at most, less than the waves smear them, and the
    // slide would cost every water pixel two more texture reads.
    vec2 cloudUv = onSkyPicture(cloudsMirrored);
    vec4 fromPictureA = texture2DLodEXT(uSkyPictureFrom, cloudUv, cloudCopy);
    vec4 fromPictureB = texture2DLodEXT(uSkyPictureTo, cloudUv, cloudCopy);
    vec4 clouds = mix(fromPictureA, fromPictureB, uSkyPictureBlend);
    float skyShows = 1.0 - clouds.a + clouds.b;
    // (red was divided by 2.3 to fit in the picture)
    vec3 sunlitCloud = uCloudInSun * clouds.r * mix(2.4, 1.85, uDaylight);
    vec3 shadedCloud = uCloudInShade * clouds.g * 0.82;
    skyMirrored = skyMirrored * skyShows + sunlitCloud + shadedCloud;
  }

  #ifdef WATER_STANDS_STEEP
  if (vWaveAhead.x > 0.0 && vWaveAhead.x < MIRRORS_WAVE_WITHIN.y && vWaveAhead.w > 0.0 && isFace < 1.0) {
    // (by the broad ripples alone, as the clouds are: each small one that met the wave's dark face was a dark speck)
    vec4 waveMirrored = waveInTheMirror(cloudsMirrored, xz / max(distanceFromCentre, 1e-3));
    skyMirrored = mix(skyMirrored, waveMirrored.rgb, waveMirrored.a * awayFromSeam * (1.0 - isFace));
  }
  #endif

  // The sun and the moon mirrored: a broad sheen, and the sun's glitter on the ripples. (Each is worked out only
  // while it is in the sky: the tests are on uniforms, which cost nothing to skip by.)
  vec3 glints = vec3(0.0);
  if (NIGHT < 1.0 && !isAllWhite) {
    // (Near the eye it goes by each ripple that is drawn. Further off those are finer than a dot, and by them it lay as
    // evenly as stars: the sun's glitter gathers in drifts, on the sides of the waves that lean towards it.)
    vec2 wavesLean = GLITTER_GATHERS.x * longSlope + GLITTER_GATHERS.y * largeRipples;
    vec3 leansToTheSun = normalize(mix(normal, normalize(waveNormal - vec3(wavesLean.x, 0.0, wavesLean.y)),
      smoothstep(GLITTER_GATHERS_FROM.x, GLITTER_GATHERS_FROM.y, cameraDistance)));
    float towardsSun = max(dot(reflect(-towardsCamera, leansToTheSun), uSunDirection), 0.0);
    float dotHere = max(max(length(pixelStepX), length(pixelStepY)), 1e-4);
    vec3 sunsPath = uSunColour * mix(vec3(1.0), LOW_SUNS_PATH, lowSun * lowSun) * sunShows;
    float narrower = mix(PATH_NARROWER_IN_CALM, 1.0, min(uWind / PATH_WIDE_FROM_WIND, 1.0));
    glints = sunsPath * pow(towardsSun, mix(SUNS_SHEEN_NARROW.x, SUNS_SHEEN_NARROW.y * narrower, lowSun))
      * mix(SUNS_SHEEN.x, SUNS_SHEEN.y, lowSun);
    if (towardsSun > 0.985) {
      // (at the two sizes that the one wanted here falls between, blended, as the sparkle below)
      float glitterWanted = clamp(1.0 / (GLITTER_DOTS_ACROSS * dotHere), GLITTER_A_METRE.x, GLITTER_A_METRE.y);
      float glitterDoubled = log2(glitterWanted / GLITTER_A_METRE.x);
      float finerGlitter = GLITTER_A_METRE.x * exp2(ceil(glitterDoubled));
      vec2 glitterDrift = vec2(uTime * 3.0, -uTime * 2.4);
      float glitter = smoothstep(0.56, 0.86, mix(noise(xz * finerGlitter + glitterDrift),
        noise(xz * finerGlitter * 0.5 + glitterDrift), ceil(glitterDoubled) - glitterDoubled));
      float byGlitter = smoothstep(GLITTER_BEYOND.x, GLITTER_BEYOND.y, cameraDistance);
      glints += sunsPath * mix(pow(towardsSun, SUNS_IMAGE_SHARP) * 5.0,
        pow(towardsSun, mix(SUNS_GLITTER_NARROW.x, SUNS_GLITTER_NARROW.y * narrower, lowSun))
          * mix(SUNS_GLITTER.x, SUNS_GLITTER.y, lowSun) * glitter * min(uWind * 2.3, 1.3), byGlitter);
    }
    // Sparkle. The ripples drawn here are the larger ones; on them ride finer ones, too small to draw, and now and
    // then one of those is tilted just so and flashes the sun at the eye. How often goes by how far a facet would
    // have to be tilted from the ripple it rides on, against how rough the wind has made the water: so the sparkle
    // is thick under the sun and thins out to a few points far to either side, and those few are what show that
    // clear water has a surface. (The gate is on arithmetic, not on a texture.)
    vec3 halfway = normalize(towardsCamera + uSunDirection);
    float facetFaces = max(dot(halfway, leansToTheSun), 0.05);
    float tiltNeeded = 1.0 / (facetFaces * facetFaces) - 1.0;
    // (Not far off, where the glitter above is all that could be told apart: the open sea is spared the work.)
    float sparkleChance = exp(-tiltNeeded / (SPARKLE_IN_A_CALM + SPARKLE_BY_WIND * uWind))
      * (1.0 - smoothstep(SPARKLES_SEEN_WITHIN.x, SPARKLES_SEEN_WITHIN.y, cameraDistance));
    if (sparkleChance > SPARKLES_FAINT_WHERE_RARE.x) {
      // (A sparkle is a few dots of the picture across, near the eye and far off: the pattern is laid at the two
      // sizes, each twice the other, that the size of a dot here falls between, and the two are blended. At one
      // size for all distances the near sparkles were white blots a finger long, and the far ones a snow of
      // specks.)
      float sizeWanted = log2(1.0 / (SPARKLE_DOTS_ACROSS * dotHere));
      float finerSize = exp2(ceil(sizeWanted));
      vec2 sparkleDrift = vec2(uTime * 2.3, -uTime * 1.9);
      float sparkle = mix(noise(xz * finerSize + sparkleDrift), noise(xz * finerSize * 0.5 + sparkleDrift),
        ceil(sizeWanted) - sizeWanted);
      // (the noise is mostly near a half: above 0.58 lies a quarter of it, above 0.82 a few points in a thousand)
      float sparkleFrom = 0.88 - 0.36 * sqrt(sparkleChance);
      // (Most are faint and few are white: all as bright as each other, they were chips of paper on the water.)
      float shines = smoothstep(sparkleFrom, sparkleFrom + SPARKLE_FROM_FAINT_TO_FULL, sparkle);
      // (And the rarer they are, the fainter: on a rough sea, far to the side of the sun, single white dots lay as
      // evenly as spilt salt.)
      glints += uSunColour * SPARKLE_BRIGHT * shines * shines * sunShows
        * smoothstep(SPARKLES_FAINT_WHERE_RARE.x, SPARKLES_FAINT_WHERE_RARE.y, sparkleChance);
    }
    // (On glassy water the sun is mirrored whole, not scattered into glitter. Its image is small: drawn several
    // times the sun's own width, it lay on clear water near the eye as white blots a pace across.)
    #ifndef WATER_ON_A_PLAIN_DAY
    if (uWind < GLASSY_BELOW_WIND) {
      glints += uSunColour * pow(towardsSun, SUNS_IMAGE_SHARP) * 5.0 * (1.0 - smoothstep(0.0, GLASSY_BELOW_WIND, uWind))
        * sunShows;
    }
    #endif
  }
  // (The moon's light on the water is glitter too, round the moon's own small image, with a faint sheen about
  // it: as one broad patch of white it was a floodlight on ice.)
  if (NIGHT > 0.0 && !isAllWhite) {
    float towardsMoon = max(dot(mirrored, uMoonDirection), 0.0);
    vec3 moonGlints = MOONLIGHT * pow(towardsMoon, 20.0) * MOON_SHEEN;
    if (towardsMoon > 0.97 && NIGHT > 0.01) {
      float glitter = smoothstep(0.5, 0.8, noise(xz * 11.0 + vec2(uTime * 2.0, -uTime * 1.6)));
      moonGlints += MOONLIGHT
        * (pow(towardsMoon, 200.0) * MOON_GLITTER * glitter * smoothstep(GLITTER_BEYOND.x, GLITTER_BEYOND.y, cameraDistance)
          + pow(towardsMoon, 1500.0) * MOON_GLITTER);
    }
    glints += moonGlints * NIGHT;
  }

  #ifdef WATER_STOPS_AFTER_MIRROR
  gl_FragColor = vec4(mix(waterBodyColour(waterDepth * colouredAsDeep, 1.0, vec3(0.0)),
    skyMirrored, fresnel) + glints, 0.9);
  return;
  #endif

  // ---- How much water the eye looks through ----

  // Water has one colour rule: its colour and how much it hides go by how much of it the eye looks through. Looking
  // down through a flat sea that is the depth. Where a wave tilts the surface towards the eye, the ray runs on
  // through the water more nearly level and through more of it, so the water there is deeper in colour and hides
  // more: a swell's face is darker than its back, and the foot of a breaking wave is a wall. Where the water has a
  // far side - the upper face of a breaking wave, its lip - a ray running level may come out again before it has
  // gone down into the sea: then the eye sees the light behind the wave, through however much water that was.
  //
  // seenDepth is that path as a depth: the depth of flat water that the eye, looking the same way, would see as
  // much of. On flat water it is the depth itself, whichever way the eye looks.
  vec3 facingNormal = isUndersideOfLip(waveNormal, towardsCamera) ? -waveNormal
    : normalize(waveNormal + towardsCamera * max(EDGE_ON - dot(waveNormal, towardsCamera), 0.0));
  vec3 intoWater = refract(-towardsCamera, facingNormal, INTO_WATER);
  float wayDown = max(-intoWater.y, 0.02);
  float wayAlong = sqrt(max(1.0 - intoWater.y * intoWater.y, 0.0025));
  // (how steeply the same ray would go down through a flat sea)
  float eyeAbove = clamp(towardsCamera.y, 0.0, 1.0);
  float wayDownIfFlat = sqrt(1.0 - INTO_WATER * INTO_WATER * (1.0 - eyeAbove * eyeAbove));
  // The water a wave has lifted above the sea around it, and the sea under that. (On the beach the swash is lifted
  // too, but it is a film on the sand: only as much water as there is counts as lifted.)
  float liftedWater = min(max(vWaterPosition.y - uSeaLevel, 0.0), max(waterDepth, 0.0));
  float seaUnderLift = max(waterDepth - liftedWater, 0.0);
  // The ray goes down through the lifted water into the sea, unless it comes out of the far side first. If it
  // does, and it is running level through no great thickness of water, the eye sees the light behind the wave:
  // the sky, and the sun in the water. Otherwise it goes on into the sea beyond, down to the floor.
  float pathToSea = liftedWater / wayDown;
  float pathToFarSide = vWaterBehind / wayAlong;
  float runsLevel = 1.0 - smoothstep(LIGHT_SEEN_DOWN_TO.x, LIGHT_SEEN_DOWN_TO.y, wayDown);
  float thinEnough = 1.0 - smoothstep(LIGHT_COMES_THROUGH.x, LIGHT_COMES_THROUGH.y, pathToFarSide);
  float seesThrough = smoothstep(0.7, 1.5, pathToSea / max(pathToFarSide, 1e-3)) * runsLevel * thinEnough;
  float pathInLift = min(liftedWater / max(wayDown, LEAST_WAY_DOWN), pathToFarSide);
  float pathSeen = pathInLift + (1.0 - seesThrough) * seaUnderLift / max(wayDown, LEAST_WAY_DOWN);
  float seenDepth = pathSeen * wayDownIfFlat;
  // (coloured by the depth round about: above)
  seenDepth *= colouredAsDeep;
  float lightThrough = seesThrough;

  // ---- The colour of the water itself ----

  // (The lagoon's water is coloured as any other water of its depth is: only the wind treats it differently.)
  float ofFace = smoothstep(FACE_STANDS_FROM.x, FACE_STANDS_FROM.y, steep);
  vec3 waterColour = waterBodyColour(seenDepth,
    mix(1.0, mix(FACE_LIT_OFF_FLOOR, SHORE_FACE_LIT_OFF_FLOOR, onShore), ofFace),
    SCATTERED_IN_FACE * ofFace * mix(1.0, SHORE_FACE_SCATTERS, onShore));
  // (the light behind a wave, seen through it: pale through a sheet, cyan through a metre of water)
  if (lightThrough > 0.0) {
    // (No wave is one thickness along its length: its glow comes and goes in patches. Even, it was a painted band.)
    float thicknessHere = pathInLift * (1.0 + LIGHT_THROUGH_PATCHY * (blotchesLarge + blotchesMedium - 1.0))
      + LIGHT_THROUGH_PATCHY * 0.25 * blotchesLarge;
    vec3 throughWave = asOnScreen(LIGHT_OF_THE_DEEP
      + mix(LIGHT_BEHIND_WAVE, LIGHT_BEHIND_SHORE_WAVE, onShore) * exp(-max(thicknessHere, 0.0) * TAKEN_THROUGH_WAVE));
    // (It is the sun's light: looked at towards the sun the wave glows with it, and with the sun behind the eye it
    // is dimmer.)
    float towardsTheSun = clamp(0.5 - 0.5 * dot(towardsCamera, uSunDirection), 0.0, 1.0);
    throughWave *= mix(LIGHT_THROUGH_DIM, LIGHT_THROUGH_GLOW, towardsTheSun);
    waterColour = mix(waterColour, throughWave, lightThrough);
  }
  waterColour *= 1.0 + clamp(FACE_RIPPLES_SHADE * shadedByRipples, -0.34, 0.34);
  // The sun lights the water through its surface: a slope turned to the sun takes in more of it than flat water
  // does and one turned away less, which is what shows a swell's shape from above. (Not a breaking wave's face:
  // that is lit through its back as much as its front.)
  float sunOnSlope = clamp(dot(shownNormal, uSunDirection) - uSunDirection.y, -0.45, 0.35);
  waterColour *= 1.0 + SUN_ON_SLOPES * sunOnSlope * uDaylight * (1.0 - smoothstep(0.04, 0.3, steep));
  // (the lines up a face are ridges of water: a little thicker and thinner, so a little darker and lighter)
  waterColour *= 1.0 + FACE_LINES_SHADE * faceLine * steep;
  waterColour *= 1.0 - SHORE_FACE_SHADE * ofFace * onShore;
  waterColour *= 0.96 + 0.09 * slick;
  float ripplesShade = dot(surfaceSlope, DEEPER_THROUGH_NEAR_SIDES * towardsCamera.xz - LIGHTER_TO_THE_SUN * uDaylight * uSunDirection.xz);
  waterColour *= 1.0 + clamp(ripplesShade, -RIPPLES_SHADE_AT_MOST, RIPPLES_SHADE_AT_MOST) * seasRipplesLeft;
  // Aerated water: where waves have just broken the water is full of bubbles and turns pale and milky.
  waterColour = mix(waterColour, AERATED_WATER, clamp(bubblesInWater * 0.8, 0.0, 0.72));
  waterColour *= waterInThisLight(uDaylight, NIGHT);

  // ---- What is behind the surface, read bent from its picture ----

  // (Not for an eye under the water, for which no picture is drawn: what follows is then for nothing, and the
  // view from below takes its place at the end. Every reading here names the copy of the picture it wants, so
  // it may be made inside this branch.)
  vec4 straightBehind = vec4(0.0, 0.0, 0.0, 1.0);
  vec4 behind = straightBehind;
  // (Nor over water so deep that nothing in it shows.)
  #ifndef WATER_WITHOUT_FLOOR
  if (uPictureDrawn > 0.5 && waterDepth < NOTHING_SHOWS_FROM && !isAllWhite) {
    vec2 onPicture = gl_FragCoord.xy * uDotOfPicture;
    // (the sand under a sheet of water that lies above or below the still sea: A_SHEET_ON_THE_SAND, above)
    // (How thick the water is as the gentle floor has it. Its picture has no smaller copies of itself, and may
    // be read here, inside a branch.)
    #ifdef WATER_HAS_GENTLE_FLOOR
    float overGentleFloor = min(waterDepth,
      vWaterPosition.y - texture2D(uGentleFloor, xz / GENTLE_FLOOR_SPAN + 0.5).r);
    #else
    float overGentleFloor = waterDepth;
    #endif
    if (overGentleFloor < A_SHEET_ON_THE_SAND.x + SHEET_LET_GO_OVER_AT_MOST) {
      // (measured from the level the raising takes the sea to lie at: the still sea's, but for a swimmer on a wave)
      float liftOverRaisingLevel = vWaterPosition.y - (cameraPosition.y - uEyeOverRaisingLevel);
      float drawnLowerInFull = clamp(liftOverRaisingLevel, -LOWERED_OUT_OF_SEA_WITHIN, LOWERED_OUT_OF_SEA_WITHIN)
        * raisedShareAtSurface(dot(toCamera.xz, toCamera.xz), uEyeOverRaisingLevel, bentLeavingSea(uRaisingShare));
      // How far along the water the reading would be shifted in full (the sand is drawn so much lower, or
      // higher, as seen from an eye so far off and so high over it), and what is kept of that:
      // SHEET_SHIFTED_AT_MOST, above.
      float shiftedInFull = abs(drawnLowerInFull) * length(toCamera.xz) / max(toCamera.y + drawnLowerInFull, 0.05);
      float shiftedBy = min(shiftedInFull, SHEET_SHIFTED_AT_MOST);
      float surfaceSlopes = sqrt(max(1.0 - waveNormal.y * waveNormal.y, 0.0)) / max(waveNormal.y, 0.3);
      float letGoOver = clamp(SHEET_LET_GO_BY_SHIFT * shiftedBy * (GENTLE_FLOOR_FALLS + surfaceSlopes),
        A_SHEET_ON_THE_SAND.y - A_SHEET_ON_THE_SAND.x, SHEET_LET_GO_OVER_AT_MOST);
      float drawnLower = drawnLowerInFull * (shiftedBy / max(shiftedInFull, 1e-4))
        * (1.0 - smoothstep(A_SHEET_ON_THE_SAND.x, A_SHEET_ON_THE_SAND.x + letGoOver, overGentleFloor));
      vec3 hereAsSeen = (viewMatrix * vec4(vWaterPosition, 1.0)).xyz;
      vec3 sandAsDrawn = hereAsSeen - viewMatrix[1].xyz * drawnLower;
      vec2 shift = (sandAsDrawn.xy / max(-sandAsDrawn.z, 0.05) - hereAsSeen.xy / max(-hereAsSeen.z, 0.05))
        * uPictureScale;
      // (and no further down than this share of the way to the picture's lower edge, where it is turned back on itself:
      // READS_TOWARDS_EDGE, above)
      onPicture += vec2(shift.x, max(shift.y, -READS_TOWARDS_EDGE * onPicture.y));
    }
    // (by the broad ripples, and by a share of the fine ones: BENDS, above)
    vec2 bendingSlope = largeRipples * max(ruffling, NEVER_QUITE_STILL) * BROAD_RIPPLES_BEND + wake.xy
      + smallRipplesSlope * uFineRipplesBend;
    vec3 slopeAsSeen = mat3(viewMatrix) * vec3(bendingSlope.x, 0.0, bendingSlope.y);
    vec2 bentAMetreDown = slopeAsSeen.xy * uPictureScale * (BENDS * uBendingShare / max(cameraDistance, 0.5));
    // A thing is moved by its own depth under the surface: the top of a coral head hardly at all, the sand at its
    // foot by more. So the picture is read twice: straight behind this spot, to find how deep what is there
    // lies, and then to one side by that depth. (Moved all alike, by the floor's depth, a head and the ground
    // round it shifted as one flat picture.)
    straightBehind = pictureAt(onPicture);
    // (past the smeared outline of anything that stands out of the sea: OUTLINE_SUSPECTED, above)
    if (depthHeld(straightBehind.a) < OUTLINE_SUSPECTED.x && waterDepth > OUTLINE_SUSPECTED.y) {
      vec2 aside = uDotOfPicture * OUTLINE_LOOKED_PAST;
      vec4 toTheRight = pictureAt(onPicture + vec2(aside.x, 0.0));
      vec4 toTheLeft = pictureAt(onPicture - vec2(aside.x, 0.0));
      vec4 above = pictureAt(onPicture + vec2(0.0, aside.y));
      vec4 below = pictureAt(onPicture - vec2(0.0, aside.y));
      if (toTheRight.a > straightBehind.a) straightBehind = toTheRight;
      if (toTheLeft.a > straightBehind.a) straightBehind = toTheLeft;
      if (above.a > straightBehind.a) straightBehind = above;
      if (below.a > straightBehind.a) straightBehind = below;
    }
    float itsDepth = clamp(depthHeld(straightBehind.a) + liftOverSea, 0.0, BENDS_NO_DEEPER_THAN);
    vec2 bentTo = onPicture + bentAMetreDown * itsDepth;
    behind = pictureAt(bentTo);
    // (A thing that stands out of the sea is not behind the water beside it: where the bent reading finds one,
    // the line is left unbent.)
    if (behind.a < 0.004) behind = straightBehind;

    // The ripples too fine to bend what is under them smear it (SMEARED_BY_FINE_RIPPLES, above): by a share of its
    // depth that grows as the eye looks less steeply down, as seen from as far off as the eye's line runs to it,
    // through the air and then the water. It is read from the picture's smaller copies, which are its softer
    // ones (SMEAR_COPYS_DOT, above).
    #ifdef WATER_PICTURE_HAS_SOFTER_COPIES
    float looksDown = clamp(towardsCamera.y, 0.02, 1.0);
    float goesDown = sqrt(1.0 - INTO_WATER * INTO_WATER * (1.0 - looksDown * looksDown));
    float smearedBy = (1.0 - INTO_WATER * looksDown / goesDown)
      * SMEARED_BY_FINE_RIPPLES * uSmearingShare * (min(ruffling, SMALL_RIPPLES_STEEPEST) + SMEARED_IN_FRESH_WIND * freshWind) * (1.0 - 0.65 * slick)
      * (1.0 - smoothstep(SMEARED_LOOKING_DOWN.x, SMEARED_LOOKING_DOWN.y, looksDown))
      * itsDepth / max(cameraDistance + itsDepth / goesDown, 0.5);
    // (No further than MOST_SMEARED_OVER dots of the picture: its smallest copies are a few dots each, and showed
    // as blocks of one colour, a head's pale top spread over the face of the wave in front of it. On a wave's steep
    // face as on flat water: left out there, the small corals behind a wave turned sharp as it stood up, and lay
    // across its face as a crackled band.)
    float dotsAcross = min(smearedBy
      * uPictureScale.x / uDotOfPicture.x * UNDER_WATER_PICTURE_SHARE, MOST_SMEARED_OVER);
    // (Only where there is a smear to read: these readings name their copy, and may be made in a branch.)
    if (dotsAcross > 1.0) {
      float copy = max(log2(dotsAcross * SMEAR_COPYS_DOT), 0.0);
      vec2 smearOnPicture = dotsAcross * uDotOfPicture / UNDER_WATER_PICTURE_SHARE;
      vec2 out1 = SMEAR_READ_OUT_AT * smearOnPicture;
      vec2 out2 = vec2(-SMEAR_READ_OUT_AT.y, SMEAR_READ_OUT_AT.x) * smearOnPicture;
      // (A softer copy has run together what stands out of the sea, whose depth is nought, with the floor round
      // it: a reading whose depth is shallower than the picture's own here, by a third and more, is left out,
      // or a rock's colour would spread over the water beside it and the beach's over the shallows.)
      float deepHere = 3.0 / max(behind.a, 0.02);
      vec4 read1 = texture2DLodEXT(uUnderWaterPicture, bentTo + out1, copy);
      vec4 read2 = texture2DLodEXT(uUnderWaterPicture, bentTo - out1, copy);
      vec4 read3 = texture2DLodEXT(uUnderWaterPicture, bentTo + out2, copy);
      vec4 read4 = texture2DLodEXT(uUnderWaterPicture, bentTo - out2, copy);
      vec4 smeared = 0.25 * (
        mix(read1, behind, clamp((behind.a - read1.a) * deepHere, 0.0, 1.0))
        + mix(read2, behind, clamp((behind.a - read2.a) * deepHere, 0.0, 1.0))
        + mix(read3, behind, clamp((behind.a - read3.a) * deepHere, 0.0, 1.0))
        + mix(read4, behind, clamp((behind.a - read4.a) * deepHere, 0.0, 1.0)));
      // (Nor is anything smeared that lies in less than a hand's breadth of water: a head whose top a trough of
      // the waves had bared showed as a block of the softer copy's dots. And the smear comes in over its first
      // dot's width: a smear narrower than a dot is the picture as it is.)
      behind = mix(behind, smeared, smoothstep(0.02, 0.06, behind.a) * smoothstep(1.0, 2.0, dotsAcross));
    }
    #endif
  }
  #endif
  // (how far under the still sea the thing behind this spot lies)
  float depthBehind = depthHeld(behind.a);
  // Land the sea never reaches is not in the picture (sea-reach.ts), and where the picture holds nothing it
  // reads as the deepest water. A sheet of the sea is drawn a little towards the eye (water-materials.ts),
  // which from high up and far off comes to metres: it then lay on the screen over the land behind the beach
  // and drew the deep there, a dark blue band along the back of every beach. Where the floor under a spot
  // stands that far out of the still sea and yet the picture has deep water behind it, the spot is not the
  // sea's to draw. (Only the lagoon's band is drawn so near the sand and so far towards the eye.)
  #ifdef WATER_IS_DRAWN_OVER_LAND
  if (hasFloor > 0.5 && depthRound - liftOverSea < -LAND_NOT_IN_PICTURE_ABOVE && depthBehind > DEEP_OVER_LAND) {
    discard;
  }
  #endif

  // ---- How much the water hides what is under it ----

  // By degrees, with how much water lies in front of the very thing that is behind this spot (water-veil.glsl):
  // the wave's own, and then the sea down to the thing, along the bent line. So a coral head is hidden by the
  // water over the head and not by the depth of the sand beside it, and a pool's walls fade as they go down.
  // (A film of water a few centimetres deep on the sand is all but invisible: no tint, no dark edge.)
  // (Where the swell breaks the water is churned up and never quite clear: cloudier, by the same rule. As a veil
  // of its own that came in with the first metre of depth, every swell crossing the crest turned from clear to
  // turquoise as it passed.)
  float churnedUp = smoothstep(CREST_BEGINS + 10.0, CREST_BEGINS + 20.0, reefDistance)
    * (1.0 - smoothstep(FORE_REEF_BEGINS + 12.0, FORE_REEF_BEGINS + 24.0, reefDistance));
  float metresInFront = pathInLift + (1.0 - seesThrough) * depthBehind / max(wayDown, LEAST_WAY_DOWN);
  float opacity = mix(0.07, 1.0, hiddenByWater(metresInFront, 1.0 + CHURNED_CLOUDIER * churnedUp
    + CLOUDIER_IN_FRESH_WIND * freshWind))
    * smoothstep(0.0, 0.4, waterDepth);
  // (a wave the light comes through still hides what is behind it)
  opacity = max(opacity, lightThrough * mix(FACE_HIDES, SHORE_FACE_HIDES, onShore));
  // Water with foam on it has bubbles in it and is a little cloudy. (Only a little: what hides the floor is the foam that is
  // drawn, below. Made all but opaque wherever foam might be, it was a dark green rim round all that is white, and filled every hole in it.)
  opacity = max(opacity, FOAMY_WATER_HIDES * smoothstep(0.1, 0.8, waveFoam) * smoothstep(0.06, 0.4, waterDepth));

  // ---- The clouds' shadows ----

  // The water under a cloud is duller, and the sun does not glitter there (nor anywhere, while a cloud stands between
  // the eye and a low sun).
  float cloudLight = texture2D(uCloudShadeMap, xz / CLOUD_SHADE_SPAN_M + 0.5).r;
  waterColour *= mix(0.62, 1.0, cloudLight);
  glints *= cloudLight * cloudLight * mix(uSunThroughCloud, 1.0, smoothstep(0.04, 0.16, uSunDirection.y));
  // (a swell line's face is darker, its back lighter, from whatever angle it is seen: the tilt alone only shows at a
  // low angle)
  // What the surface mirrors, and what that hides: the mirror lies over the water, and both over the floor, by
  // as much of the light as the law has the surface mirror, ripple by ripple. So near the eye a few streaks of
  // sky lie on clear water, a faint sheen of sky lies on all of it, and far off the sky has four tenths of it
  // and the water and its floor the rest. And a film of water on the sand mirrors nothing: there the sky only
  // tints the water.
  float mirrorHides = smoothstep(0.05, 0.5, waterDepth);
  vec3 inMirror = mix(skyMirrored, waterColour, mirrorsTheSea);
  glints *= 1.0 - mirrorsTheSea;
  vec3 tinted = mix(waterColour, inMirror, fresnel * (1.0 - mirrorHides));
  // (What shows through the water is the thing the picture holds, greyed and behind the water's glow by its own depth
  // (water-veil.glsl), and not whatever the frame has drawn straight behind this spot.)
  vec3 waterLight = uDaylight * waterInThisLight(uDaylight, NIGHT) * mix(0.62, 1.0, cloudLight);
  vec3 seenBehind = seenDownThroughWater(behind.rgb, depthBehind,
    mix(GREYS_UNDER_WATER.x, GREYS_UNDER_WATER.y, inLagoon), waterLight);
  vec3 colour = mix(seenBehind, tinted, opacity);
  colour = lightAsOnScreen(mix(lightOf(colour), lightOf(inMirror), fresnel * mirrorHides)) + glints;
  colour *= (1.0 - 0.13 * swellLineSide) * (1.0 - UNDER_LIP_DARK * underLip);
  // (All of it is drawn now but for a film of water on the sand, which the end of the colouring clears. What is laid on it from
  // here on is laid by how much the water itself hides, or in clear shallows the thinnest of it stands out.)
  float waterHides = 1.0 - (1.0 - opacity) * (1.0 - fresnel * mirrorHides);
  opacity = 1.0;

  #ifdef WATER_STOPS_AFTER_COLOUR
  gl_FragColor = vec4(colour, opacity);
  return;
  #endif

  // ---- White horses ----

  // In a high wind the chop crests and breaks: a stretch of a crest turns white and tumbles for a couple of seconds,
  // and the foam it leaves lies on the water behind it, thinning to lace and fading as the crest runs on. Two
  // families of crests cross, 28 degrees either side of the wind, so that there are no rows and so that from any
  // side some crests are seen broadside on. In sheltered water - the lagoon, and the reef flat between the ocean
  // beach and the breakers - they are a third the size, lower and fewer, and leave little foam (on the reef flat
  // less still); in the lagoon only where it is deep, and none among the breakers themselves.
  // windFoam: foam lying on the water (the lagoon's shore waves add theirs below); whiteCrests: crests standing up.
  float windFoam = 0.0;
  float whiteCrests = 0.0;
  #ifdef WATER_HAS_WHITECAPS
  {
    // (Not over the reef, whose waves the mesh has: there the chop's own crests are white as far as they can be told apart.)
    #ifndef WATER_STANDS_STEEP
    if (cameraDistance > WHITECAPS_ARE_FAR.x && whitecaps > 0.003) {
      // (in sheltered water everything is measured three times larger, so the crests come out a third the size)
      float scale = 1.0 + 2.0 * sheltered;
      float crestBend = ((blotchesMedium - 0.5) * 2.5 + (blotchesLarge - 0.5) * 5.0 + (windPatches - 0.5) * 30.0)
        * scale;
      vec2 scaledXz = xz * scale;
      vec2 fromCamera = xz - cameraPosition.xz;
      float levelDistance = max(length(fromCamera), 1.0);
      fromCamera /= levelDistance;
      float crestHeight = mix(0.6, mix(0.15, 0.2, inLagoon), sheltered) * whitecaps * scale;
      float eyeHeight = max(cameraPosition.y - vWaterPosition.y, 0.4);
      float rise = crestHeight * levelDistance / eyeHeight;
      float rarity = mix(0.75, 0.59, whitecaps) + mix(0.09, 0.06, inLagoon) * sheltered;
      float shorter = 1.0 + 1.5 * sheltered;
      vec2 wind = WIND_DIR;
      // (28 degrees either way)
      vec2 directionA = vec2(wind.x * 0.883 - wind.y * 0.469, wind.x * 0.469 + wind.y * 0.883);
      vec2 directionB = vec2(wind.x * 0.883 + wind.y * 0.469, -wind.x * 0.469 + wind.y * 0.883);
      float pixelAlongA = abs(dot(pixelStepX, directionA)) + abs(dot(pixelStepY, directionA));
      float pixelAlongB = abs(dot(pixelStepX, directionB)) + abs(dot(pixelStepY, directionB));
      float farCrests = max(
        whiteHorses(scaledXz, crestBend, shorter, directionA, CRESTS_A_SPACING, CRESTS_A_SPEED,
          uTime, 3.1, rarity, fromCamera, rise, pixelAlongA * scale / CRESTS_A_SPACING),
        whiteHorses(scaledXz, -crestBend, shorter, directionB, CRESTS_B_SPACING, CRESTS_B_SPEED,
          uTime, 8.7, rarity, fromCamera, rise, pixelAlongB * scale / CRESTS_B_SPACING));
      whiteCrests = farCrests * smoothstep(WHITECAPS_ARE_FAR.x, WHITECAPS_ARE_FAR.y, levelDistance);
    }
    #endif
  }
  #endif

  // ---- The lagoon's shore waves ----

  // From a medium wind up, small waves come ashore on the lagoon's beaches (lagwave.glsl; terrain-colour.glsl draws
  // what they do on the sand; in a high wind the band mesh gives them height). The water there is too clear and thin
  // to show much: ahead of each crest its face is a faint darker band (there you look into the water, not at the
  // sky), its back a thin line of sky; from where it breaks - the bigger the wave, the further out - it is white.
  #ifdef WATER_IS_LAGOON
  // (and only from the wind that raises them: below it lagExposure is nothing)
  if (uWind > LAGOON_WAVES_FROM_WIND && depthOverSand < 1.6) {
    float shoreWaves = lagExposure(xz);
    if (shoreWaves > 0.003) {
      vec3 shoreWave = lagWave(xz, depthOverSand, uTime);
      float secondsSinceCrest = shoreWave.x;
      // 0 as a crest passes, 1 as the next one comes
      float wavePhase = secondsSinceCrest / LW_T;
      float waveSize = shoreWave.y * shoreWaves;
      float nextWaveSize = shoreWave.z * shoreWaves;
      float shoaling = (1.0 - smoothstep(0.4, 1.5, depthOverSand)) * smoothstep(0.14, 0.28, depthOverSand)
        * min(nextWaveSize, 1.0);
      float waveFace = smoothstep(0.80, 0.95, wavePhase) * (1.0 - smoothstep(0.95, 1.0, wavePhase)) * shoaling;
      colour = mix(colour, waterColour * 0.45, waveFace * 0.7 * max(waterHides, waveFace * 0.3));
      float waveBack = smoothstep(0.94, 1.0, wavePhase) * shoaling;
      colour = mix(colour, skyMirrored * 1.05, waveBack * 0.5 * max(waterHides, waveBack * 0.32));
      // (nothing is drawn here in the last hand's depth: the sand shader draws the foam there, since only it knows
      // exactly where the ground's own triangles meet the water)
      float breaksAtDepth = 0.1 + 0.26 * min(waveSize, 1.8);
      float broken = 1.0 - smoothstep(0.6, 1.15, depthOverSand / breaksAtDepth);
      windFoam = max(windFoam, lagFoam(secondsSinceCrest, waveSize,
        lagSecondsInADot(depthOverSand, max(length(pixelStepX), length(pixelStepY)))) * broken * smoothstep(0.10, 0.2, depthOverSand));
    }
  }
  #endif

  #ifdef WATER_STOPS_AFTER_WHITE_HORSES
  gl_FragColor = vec4(mix(colour, vec3(1.0), clamp(windFoam + whiteCrests, 0.0, 1.0)), opacity);
  return;
  #endif

  // The far crests' white and the lagoon's shore waves', by the same rules. (Only the flat sheets have either.)
  #ifndef WATER_STANDS_STEEP
  if (windFoam > LEAST_WIND_FOAM || whiteCrests > 0.003) {
    vec4 foamSmall = vec4(0.5);
    vec4 foamFine = vec4(0.5);
    if (windFoam > LEAST_WIND_FOAM) {
      foamSmall = smallLaceAt(laceFrom, laceStepX, laceStepY);
      foamFine = fineLaceAt(laceFrom, laceStepX, laceStepY);
    }
    float white = max(whatWhitecapsLeave(windFoam, foamSmall, foamFine, 0.5, 1.0, dotAcross, inLagoon), whiteCrests)
      * smoothstep(0.03, 0.12, waterDepth);
    if (white > whitecapHere.x) {
      whitecapHere = vec4(white, windFoam, frothFacesSun(waveNormal, foamSmall.rg + foamFine.rg - 1.0), 1.0);
    }
  }
  #endif
  #if defined(WATER_HAS_WHITECAPS) || !defined(WATER_STANDS_STEEP)
  if (whitecapHere.y > 0.0 || whitecapHere.x > 0.0) {
    colour = mix(colour, UNDER_WHITECAP * (0.45 + 0.55 * uDaylight) * (1.0 - 0.8 * NIGHT), 0.3 * whitecapHere.y);
    vec3 shade = mix(SHADED_FOAM, vec3(1.06), whitecapHere.z) * mix(SHADED_FOAM * WHITECAP_CREASES, vec3(1.0), whitecapHere.w);
    colour = mix(colour, foamInThisLight(uDaylight, NIGHT) * shade, min(whitecapHere.x, 0.94));
  }
  #endif

  // ---- Foam ----

  float foam = 0.0;
  // (None of it is worked out where there can be none, which is most of the sea: wavesFoam, above, or the white water's,
  // which puts its own in waveFoam. The wind's is drawn by now.)
  bool wavesMayFoam = IS_FLAT_SHEET < 0.5 && (wavesFoam || nearWhiteWater || isLip);
  #ifndef WATER_WITHOUT_FOAM
  #ifdef WATER_STANDS_STEEP
  vec2 foamStepX = dFdx(laceFrom);
  vec2 foamStepY = dFdy(laceFrom);
  vec2 roundShoreSteps = vec2(dFdx(directionFromCentre), dFdy(directionFromCentre));
  vec2 fromBeachSteps = vec2(dFdx(metresOffBeach), dFdy(metresOffBeach));
  vec2 upWaterSteps = vec2(dFdx(overSeaLevel), dFdy(overSeaLevel));
  #endif
  if (wavesMayFoam) {
    // Foam lies on the water and goes with it, slowly, while the ripples run through under it: so its lace and its
    // bubbles have readings of their own that only drift, one as fine as the small ripples and one finer, 1.3 m across.
    vec4 foamSmall = vec4(0.5);
    vec4 foamFine = vec4(0.5);
    vec4 laceBends = vec4(0.5);
    vec4 foamBroad = vec4(0.5);
    float shoreStreak = 0.5;
    vec4 steepFoam = vec4(0.5);
    #ifdef WATER_STANDS_STEEP
    foamSmall = smallLaceAt(laceFrom, foamStepX, foamStepY);
    foamFine = fineLaceAt(laceFrom, foamStepX, foamStepY);
    foamBroad = broadLaceAt(laceFrom, foamStepX, foamStepY, laceBends);
    // Streaks that run the way the waves travel, laid out along the shore and stretched 3.6 times across it: foam drawn out
    // behind white water.
    vec4 shoreStreaks = detailAt(vec2(directionFromCentre * 25.4648, metresOffBeach * 0.035 - uTime * 0.004),
      vec2(roundShoreSteps.x * 25.4648, fromBeachSteps.x * 0.035), vec2(roundShoreSteps.y * 25.4648, fromBeachSteps.y * 0.035));
    shoreStreak = mix(0.5, shoreStreaks.a * 0.6 + shoreStreaks.b * 0.4, awayFromSeam);
    // Along the shore and up the water's height alike, for foam on steep water - the front of white water, the mass
    // a landed lip throws up - where the readings laid on from above would be smeared down it.
    // (It runs down the water as white water tumbles: STEEP_FOAM_FALLS metres a second.)
    if (steep > STEEP_ENOUGH.x || overSeaLevel > PILED_FROM.x) {
      steepFoam = detailAt(vec2(directionFromCentre * STEEP_FOAM_ROUND, (overSeaLevel + uTime * STEEP_FOAM_FALLS) * 0.33),
        vec2(roundShoreSteps.x * STEEP_FOAM_ROUND, upWaterSteps.x * 0.33),
        vec2(roundShoreSteps.y * STEEP_FOAM_ROUND, upWaterSteps.y * 0.33));
    }
    #endif
    // The wave model says how much (waveFoam); the detail texture turns that into lace where it is thin and a white
    // sheet with holes where it is thick (soft patches only, further away, where the lace would be too fine to see).
    // The pattern drifts slowly with the ripples instead of racing ashore.
    // (the finest net only here and there: everywhere alike, it was a mesh stocking)
    float laceNear = max(foamSmall.a, foamFine.a * (0.35 + 0.95 * smoothstep(0.38, 0.62, foamSmall.b)));
    float laceFar = 0.22 + blotchesMedium * 0.36 + blotchesLarge * 0.30;
    #ifdef WATER_STANDS_STEEP
    // (Foam the waves leave is torn into holes of every size, from a finger's width to a stride and more. So the
    // small net fills the meshes of the broad one here, and there leaves them open. With the small one alone a
    // sheet of foam was a honeycomb.)
    float smallNetHere = 1.0 - SMALL_LACE_GIVES_WAY * smoothstep(0.42, 0.58, foamBroad.b);
    // (Its threads are stout here and thin there, and in places the small net is strung across its meshes.)
    float broadThreads = smoothstep(BROAD_LACE_THREADS.x, BROAD_LACE_THREADS.y, foamBroad.a)
      * mix(THREADS_THIN_TO, 1.0, smoothstep(0.35, 0.60, laceBends.b));
    float strungAcross = smoothstep(0.35, 0.95, foamSmall.a) * smoothstep(0.45, 0.62, laceBends.a);
    broadThreads = max(broadThreads, STRUNG_ACROSS * strungAcross);
    laceNear = max(0.9 * broadThreads, laceNear * smallNetHere);
    laceFar = mix(laceFar, 0.05 + 0.78 * broadThreads + 0.14 * foamBroad.b, 0.9);
    #endif
    laceNear = laceNear * 0.6 + (foamSmall.b + foamFine.b) * 0.2;
    float lace = mix(laceNear, laceFar, smoothstep(8.0, 30.0, cameraDistance)) * 0.62 + shoreStreak * 0.38;
    // (on steep water the pattern is the reading laid along it, drawn out into streaks the way the water falls)
    float steepLace = mix(steepFoam.a * 0.55 + steepFoam.b * 0.45, fallingStreak, 0.45) * awayFromSeam
      + 0.5 * (1.0 - awayFromSeam);
    lace = mix(lace, steepLace, steep);
    // (The white mass is no lace at all, nor a falling sheet: it is thick white water, in lumps.)
    float wholeMass = smoothstep(MASS_IS_WHOLE.x, MASS_IS_WHOLE.y, whiteMass);
    lace = mix(lace, 0.6 + 0.4 * massOpenness, wholeMass);
    // (Nor is the falling lip, which has lumps of its own: the lace on it was a skin of little cells.)
    lace = mix(lace, 0.46 + 0.36 * lipWhite, ofLip);
    // (where the lace pattern is above this the foam is white, below it blue-grey)
    float whiteLaceThreshold = 0.3;
    // (how far this is the thin sheet of water on the sand: below)
    float onSand = 0.0;
    if (wavesMayFoam) {
      // (how far this is the thin sheet on the sand, where foam stays lace: above)
      onSand = 1.0 - smoothstep(SHEET_ON_SAND_UNDER.x, SHEET_ON_SAND_UNDER.y, waterDepth);
      // (With none of the waves' foam here, the threshold is what laceThreshold gives for none, and only the foam
      // round a rock is left to draw.)
      whiteLaceThreshold = 1.0;
      if (waveFoam > 0.0) {
        // The foam's edge towards the beach is scalloped: it reaches the sand in tongues a few strides across, and
        // between them thins out short of it. (The wave model ends the foam along one even line, a stride off the
        // beach. The tongues stand still on the beach, as a beach's cusps do. Not a wave's own white water, which ends by
        // itself: between the tongues it was cut through, and showed its bare blue front in windows a stride wide.)
        float foamOfWaves = waveFoam;
        if (metresOffBeach < SCALLOPS_REACH + 1.5) {
          float betweenTongues = 1.0 - smoothstep(0.3, 0.75, noise(xz * SCALLOPS_A_METRE));
          foamOfWaves *= mix(smoothstep(-0.4, 0.8, metresOffBeach - SCALLOPS_REACH * betweenTongues), 1.0, whiteMass);
        }
        // only foam the waves made; no standing lace along the beach
        float foamAmount = clamp(foamOfWaves * (0.75 + 0.5 * blotchesMedium), 0.0, 1.0);
        #ifdef WATER_STANDS_STEEP
        // (Lying foam is thick here and thin a stride away: thick everywhere, it was a sheet of paper. Not the white
        // mass nor what the lip has just made, which is white all through.)
        float lies = (1.0 - whiteMass) * (1.0 - steep) * (1.0 - onSand)
          * (1.0 - smoothstep(FOAM_IS_FRESH.x, FOAM_IS_FRESH.y, waveFoam));
        // (And it is never so thick that it closes over the holes of its lace: behind each wave lay a sheet of white
        // paper, where the sea shows through in a hundred windows as soon as the crest has gone by.)
        foamAmount = mix(foamAmount, min(foamAmount, LYING_FOAM_AT_MOST), (1.0 - wholeMass) * (1.0 - steep) * (1.0 - onSand));
        foamAmount *= mix(1.0, mix(FOAM_THINS_TO, 1.0, smoothstep(0.40, 0.62, foamBroad.b)), lies);
        #endif
        // the sheet of water sliding up and down the sand carries a white edge and a little lace, not a grey veil
        float offTheSheet = max(smoothstep(0.03, 0.15, waterDepth), smoothstep(0.4, 0.8, foamOfWaves));
        foamAmount *= mix(0.3, 1.0, offTheSheet);
        float threshold = mix(laceThreshold(foamAmount), laceThresholdOnSand(foamAmount), onSand);
        whiteLaceThreshold = max(threshold, -0.05);
        foam = foamAsLace(foamAmount, threshold, lace, LACE_SOFTENS * cameraDistance);
        // from far off the lace is too fine to see: thin foam then reads as a pale veil, patchier where it is thinner
        float veil = clamp(foamAmount * (0.30 + 1.1 * lace), 0.0, 1.0);
        foam = mix(foam, veil, smoothstep(LACE_SEEN_FROM.x, LACE_SEEN_FROM.y, cameraDistance) * offTheSheet);
        foam = max(foam,
          smoothstep(mix(0.72, FOAM_COVERS_FROM, onSand), 1.0, max(foamAmount, foamOfWaves * max(whiteMass, steep))) * (0.55 + 0.45 * smoothstep(0.3, 0.7, lace)));
        // a line of foam at the very edge of moving water (not round a still puddle lying in a dip in the sand)
        float waterEdge = 1.0 - smoothstep(0.0, 0.06, waterDepth);
        foam = max(foam, waterEdge * smoothstep(0.45, 0.75, lace + 0.15) * smoothstep(0.06, 0.22, foamOfWaves));
      }
      float churned = clamp(waveHeight * 3.0 + waveFoam, 0.0, 1.0);
      foam = max(foam, foamRoundRocks * smoothstep(0.45, 0.75, lace + 0.30 * churned));
    }
    // (All of the foam's shading is worked out only where there is foam: over most of the sea there is none.)
    if (foam > 0.0) {
      // (the foam's own readings, turned back as they were turned: the small lumps of its surface)
      vec2 f3 = foamSmall.rg - 0.5;
      vec2 f4 = foamFine.rg - 0.5;
      vec2 foamSlope = vec2(f3.x * 0.28 - f3.y * 0.96, f3.x * 0.96 + f3.y * 0.28) + vec2(-f4.x - f4.y, f4.x - f4.y) * 0.71;
      // Foam is white where it is thick and blue-grey where it thins; the ripples under it catch the sun, so it looks
      // frothy.
      float closeUp = 1.0 - smoothstep(5.0, 22.0, cameraDistance);
      // (The ripples are laid on from above: on steep water, and on the white mass a landed lip throws up, they would
      // be smeared down it in streaks, so there the foam goes by the readings laid along the surface instead.)
      float laidFromAbove = (1.0 - steep) * (1.0 - steep) * (1.0 - whiteMass);
      // (Faintly: darker by more than this, foam in full sun had patches of a dirty cream in it.)
      float frothTilt = dot(foamSlope, uSunDirection.xz) * 0.5 * closeUp * laidFromAbove;
      float froth = clamp(0.98 + frothTilt, 0.93, 1.05);
      vec3 foamColour = foamInThisLight(uDaylight, NIGHT) * froth;
      // close up, even thick foam is a mass of bubbles with water showing between them
      // (not the white mass: water showing through it in specks made it look like ice)
      float bubbles = mix(foamFine.a, steepFoam.a, steep);
      // (nor the sheet of a falling lip, which is drawn out in streaks: the bubbles were rows of dots on it)
      float isSheet = steep > 0.05 ? smoothstep(SHEET_THICKNESS.x, SHEET_THICKNESS.y, vWaterBehind) : 0.0;
      foam *= 1.0 - 0.28 * (1.0 - smoothstep(0.25, 0.75, bubbles)) * (1.0 - smoothstep(3.0, 14.0, cameraDistance))
        * (1.0 - max(max(whiteMass, ofLip), isSheet));
      // no foam at all on water a few centimetres deep unless the wave model put plenty there (the white edge of the swash)
      foam *= max(smoothstep(0.03, 0.10, waterDepth), smoothstep(0.2, 0.4, waveFoam));
      foam = min(foam, 0.94);
      // (Where a sheet of foam is thin - the hollows of its pattern - the water under it shows through: painted solid
      // there, in thin foam's colour, a sheet of foam looked like snow with pools of meltwater in it. Not the white
      // mass, which is thick all through.)
      float thickFoam = smoothstep(whiteLaceThreshold, whiteLaceThreshold + 0.26, lace);
      // (on the sand, less still: there the holes of the lace are wet sand, and it is their darkness against the
      // white threads that makes it lace)
      foam *= mix(mix(THIN_FOAM_HIDES, THIN_FOAM_HIDES_ON_SAND, onSand), 1.0, max(thickFoam, whiteMass));
      // (And it hides all that is behind it: the glints of the water, through a cover not quite whole, were threads in it.)
      foam = max(foam, smoothstep(SOLID_WHITE.x, SOLID_WHITE.y, whiteMass));
      vec3 foamThickness = mix(mix(THIN_FOAM, FLAT_FOAM, thickFoam), vec3(1.02),
        max(max(whiteMass, lipEdge), LIP_SHEET_PALE * ofLip * lipWhite));
      // (the foam is lit as a rougher surface than the water: the ripples' tilt counts for more close up, and the lace
      // and the streaks give it lumps of its own)
      vec3 rippleTilt = vec3(-foamSlope.x, 0.0, -foamSlope.y)
        * (1.2 + 1.3 * (1.0 - smoothstep(4.0, 30.0, cameraDistance)));
      // (Only a little: a sheet of foam lying on the water is nearly flat. Tilted more, half of it stood in its own
      // blue-grey shade, and it looked like snow lying in drifts.)
      vec3 lumps = vec3(shoreStreak - 0.5, 0.0, lace - 0.5) * FLAT_FOAM_LUMPS;
      // (Piled-up white water - steep, or standing high - is a heap of lumps: on it the lumps are those of the reading
      // laid along the surface, they tilt it more, and the hollows between them are in shade.)
      float piledUp = max(steep, smoothstep(PILED_FROM.x, PILED_FROM.y, overSeaLevel));
      vec3 upTheSlope = cross(waveNormal, vec3(alongWave.x, 0.0, alongWave.y));
      vec2 steepSlope = (steepFoam.rg - 0.5) * awayFromSeam;
      vec3 steepLumps = (vec3(alongWave.x, 0.0, alongWave.y) * steepSlope.x + upTheSlope * steepSlope.y) * PILED_LUMPS;
      // (The white mass is lit as a cloud is: round puffs of many sizes, bright where they face the sun and softly
      // shaded where they turn away and in the creases between them - a pale shade, not the blue-grey of thin foam.)
      vec3 massTilt = vec3(0.0);
      if (whiteMass > 0.0) {
        vec3 alongShore = vec3(-xz.y, 0.0, xz.x) / max(distanceFromCentre, 1e-3);
        // (Low down on the big wave there is only shade, with little in it: seen along it, its billows there were combed hair.)
        massTilt = -(alongShore * massSlope.x + cross(waveNormal, alongShore) * massSlope.y)
          * mix(1.0, smoothstep(HEAP_SHOWS_FROM.x, HEAP_SHOWS_FROM.y, massHeightsUp), 1.0 - ofBore);
        massTilt.xz -= xz / max(distanceFromCentre, 1e-3) * BORE_FRONT_TILT * (1.0 - massHeightsUp) * ofBore;
      }
      vec3 foamNormal = normalize(waveNormal + (rippleTilt + lumps) * laidFromAbove
        + steepLumps * piledUp * (1.0 - whiteMass) + massTilt * whiteMass);
      float facesSun = dot(foamNormal, uSunDirection);
      vec3 foamShade = mix(SHADED_FOAM, vec3(1.06), clamp(facesSun * 1.1 + 0.2, 0.0, 1.0));
      foamShade *= 1.0 - PILED_HOLLOWS * piledUp * (1.0 - smoothstep(0.25, 0.6, lace)) * (1.0 - whiteMass);
      if (whiteMass > 0.0) {
        float massLit = MASS_LIT.x + MASS_LIT.y * facesSun;
        massLit += HEAP_FOOT_LIGHT * (1.0 - smoothstep(0.0, HEAP_FOOT_LIGHT_TO, massHeightsUp)) * (1.0 - ofBore);
        massLit += heapGrain;
        massLit -= BORE_HOLLOWS * (1.0 - smoothstep(0.25, 0.75, massOpenness)) * ofBore;
        foamShade = mix(foamShade, whiteWaterLight(massLit, massHeightsUp, sunIsBehind(-towardsCamera.xz, uSunDirection, NIGHT)), whiteMass);
      }
      float fallingSheet = steep * (1.0 - whiteMass) * smoothstep(SHEET_THICKNESS.x, SHEET_THICKNESS.y, vWaterBehind);
      foamShade = mix(foamShade, SHEET_LIT_THROUGH * (0.86 + 0.28 * fallingStreak), 0.75 * fallingSheet * uDaylight);
      foamShade = mix(foamShade, mix(LIP_CLEAR_WATER, mix(LIP_SHADED, LIP_WHITE, lipLit), lipWhite), ofLip);
      foam *= 1.0 - LIP_CLEAR * ofLip * (1.0 - lipWhite);
      // (thin foam is a film, with no lumps to stand in each other's shade)
      foamShade = mix(vec3(1.0), foamShade, max(thickFoam, whiteMass));
      colour = mix(colour, foamColour * foamThickness * foamShade, foam * max(waterHides, foam));
    }
  }
  #endif
  // water under a few cm deep is invisible unless it carries foam
  opacity = max(opacity * smoothstep(0.01, 0.12, waterDepth), foam * smoothstep(0.0, 0.045, waterDepth));

  #ifdef WATER_IS_BREAKER
  // (Behind the thin sheet of a lip is the wave that throws it, and not the reef the picture of the floor would show.)
  opacity = mix(opacity, 1.0, ofLip);
  #endif

  #ifdef WATER_STOPS_AFTER_FOAM
  gl_FragColor = vec4(colour, opacity);
  return;
  #endif

  // ---- Haze, the view from under water, and the debug colour ----

  // haze towards the horizon, much less when looking down from high up
  float haze = 1.0 - exp(-cameraDistance * 0.00042 * (1.0 - 0.8 * clamp(towardsCamera.y, 0.0, 1.0)));
  colour = mix(colour, uSkyHorizon, haze);
  opacity = mix(opacity, 1.0, haze);
  #ifdef WATER_SHOWS_DEBUG_COLOURS
  if (abs(uDebugMode - 3.0) < 0.5) {
    colour = PLAIN_WATER;
    opacity = 0.95;
  }
  // (uDebugMode 4: the sea floor's pictures, for looking at from the air. The depth as colour, from sand through
  // green to blue; each swell's crests as lines travelling in, white for the main swell and yellow for the second;
  // and red where a middling wave, one that breaks in water 1.7 m deep, broke within the last few seconds.)
  if (abs(uDebugMode - 4.0) < 0.5) {
    vec2 pictureUv = xz / SEA_PICTURE_SPAN + 0.5;
    vec4 seaFloor = texture2D(uSeaFloor, pictureUv);
    float depth = seaFloor.z;
    vec3 shallows = mix(vec3(0.93, 0.87, 0.66), vec3(0.20, 0.78, 0.62), smoothstep(0.0, 1.5, depth));
    colour = mix(shallows, vec3(0.05, 0.22, 0.50), smoothstep(1.5, 9.0, depth));
    float mainArrival = dot(xz, SWELL_0_TOWARDS) / OPEN_SEA_SPEED + seaFloor.x;
    float secondArrival = dot(xz, SWELL_1_TOWARDS) / OPEN_SEA_SPEED + seaFloor.y;
    float mainCrest = 1.0 - smoothstep(0.03, 0.06, abs(fract((uTime - mainArrival) / SWELL_0_PERIOD) - 0.5));
    float secondCrest = 1.0 - smoothstep(0.02, 0.04, abs(fract((uTime - secondArrival) / SWELL_1_PERIOD) - 0.5));
    colour = mix(colour, vec3(1.0, 0.92, 0.35), 0.8 * secondCrest);
    colour = mix(colour, vec3(1.0), mainCrest);
    opacity = 1.0;
  }
  #endif
  // (a dot's worth of noise: it breaks up the bands a smooth gradient shows in 8-bit colour)
  colour += (hash(gl_FragCoord.xy) - 0.5) * (2.0 / 255.0);
  if (uPictureDrawn > 0.5) {
    // (what a film of water on the sand leaves clear, and the foam does not cover)
    colour = colour * opacity + seenBehind * (1.0 - opacity);
    opacity = 1.0;
  }
  #ifdef WATER_STANDS_STEEP
  float heightsToFoot = max(vWaveAhead.x - FOOT_LIES_AHEAD * vWaveAhead.y, 0.0) / max(vWaveAhead.y, 0.1);
  // (Not the shore's: those are told to be white all along, broken or not, and a dark belt ran before them.)
  float beforeWhite = smoothstep(0.6, 1.0, vWaveAhead.x / max(FOOT_LIES_AHEAD * vWaveAhead.y, 0.1)) * smoothstep(0.2, 0.8, vWaveAhead.z)
    * smoothstep(0.0, 0.8, vWaveAhead.w) * (1.0 - ofShore(metresOffBeach));
  colour *= 1.0 - FOOT_SHADE * exp(-FOOT_SHADE_ENDS * heightsToFoot) * beforeWhite * (1.0 - max(whiteMass, isFace));
  #endif
  gl_FragColor = vec4(colour, opacity);
  #endif
}
