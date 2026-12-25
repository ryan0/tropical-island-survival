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
// Each is compiled with only what it can show: WATER_IS_LAGOON for the last two, WATER_STANDS_STEEP for the two meshes
// whose water can stand steep, and WATER_IS_BREAKER for the breaker's (the materials' defines); those two read the foam
// that lies on the sea from the picture of it (WATER_KEEPS_FOAM, foam-picture.ts). All read the ground's height and the
// shore from pictures (WATER_FLOOR_FROM_PICTURE, WATER_SHORE_FROM_PICTURE), where the formulas were worked out for every
// dot: a debug switch goes back to each formula, to compare. Other debug switches draw the wave mesh in one colour
// (WATER_BARE), end the colouring part-way (WATER_STOPS_AFTER_...) or leave a part of it out
// (WATER_WITHOUT_...), to read from the frame rate what each costs (docs/DEVICE_NOTES.md).
//
// This file is the order the colour is worked out in; each part is a file of water-colour/, with the numbers to retune at its
// head, and what more than one part goes by is here. The parts are pieces of one long function, colourTheWater: each goes by
// names that the parts before it have set, and says at its head whose (but for this-point, depth and water-shape, which all go
// by). The functions they call are in water-colour/functions/.
//
// Needs
//   the uniforms and varyings below, and three.js's cameraPosition (given to every ShaderMaterial);
//   these defines, which sea-defines.ts writes from the configs:
//     WATER_SWELL, LONG_SWELL_SLOPE   the swell's trains (sea-config.ts)
//     REEF_MAP_SPAN                   the side of the square about the atoll's centre that the reef's map covers
//     FLOOR_HEIGHT_SPAN               the side of the square that the picture of the ground's height covers
//     SHORE_ROUND_FROM                the radius the shore's picture measures the shoreline from (sea-config.ts)
//     CLOUD_SHADE_SPAN_M              the side of the square that the map of the clouds' shadows covers
//     USUAL_WIND                      the island's usual breeze (sky-config.ts): the ripples are as strong as they
//                                     were tuned at this wind
//     BAND_UP_BEACH                   how far up the beach the lagoon's shore band reaches (water-config.ts)
//     BAND_SHOWN_WITHIN               the band is drawn within this distance of the eye (water-config.ts)
//     WIND_BLOWS                      which lagwave.glsl uses;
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
// The detail texture (detail-texture.ts): red and green the slope of a field of small waves, blue their height, alpha
// a net of lines.
uniform sampler2D uDetail;
uniform sampler2D uRipples;    // the ripples the wind raises (ripples-picture.ts)
// The map of how high the coral heads stand (reef-map.ts).
uniform sampler2D uReefMap;
uniform sampler2D uSeaFloor;      // the sea floor as the waves know it: (delay of swell 0, of swell 1, depth, how well swell 0's crest is followed)
// The shore in each direction from the centre, as a picture one dot high (shore-round-picture.ts): read in place
// of the shore's formula while WATER_SHORE_FROM_PICTURE is defined, which it is but for a debug switch.
uniform sampler2D uShoreRound;
// The ground's height as a picture (floor-height-picture.ts): read in place of the island's formula while
// WATER_FLOOR_FROM_PICTURE is defined, which it is wherever the picture could be drawn.
uniform sampler2D uFloorHeight;
// The ground's height with its steep places filled in (gentle-floor-picture.ts), over GENTLE_FLOOR_SPAN metres.
uniform sampler2D uGentleFloor;
// The two sky pictures being blended, and how far from A to B (sky-pictures.ts); the colours of cloud in the sun and in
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
#include "../sky/clouds-over-sky"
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
#include "../shaders/shared/on-the-screen"

// ---- Numbers that more than one part goes by ----

// No ripple is seen more nearly edge on than this (the cosine of its angle to the eye).
const float EDGE_ON = 0.03;
// What is drawn on steep water alone (the ripples and lines of a wave's face, foam that runs down) comes in as it is so
// steep: 1 - the upward part of its normal.
const vec2 STEEP_ENOUGH = vec2(0.012, 0.04);
// (the picture of ripples holds three typical heights to either side: ripples-picture.ts)
const float RIPPLES_TYPICAL_HEIGHT = 0.136;
// The wind's chop is the mesh's to draw within the first of these distances of the eye (m), and the pictures' beyond the
// second.
const vec2 CHOP_IS_MESHES = vec2(120.0, 420.0);
// With no wind the broad ripples keep this share of the slope they have in the usual breeze.
const float NEVER_QUITE_STILL = 0.25;
// The small ripples are never steeper than so many times what they are in the usual breeze: in a gale it is the waves that
// grow.
const float SMALL_RIPPLES_STEEPEST = 1.0;
// Between these distances (m) white horses turn from the ripples' own crests, breaking, to white dashes that stand up.
const vec2 WHITECAPS_ARE_FAR = vec2(60.0, 160.0);
// The moon's light mirrored in the water.
const vec3 MOONLIGHT = vec3(0.55, 0.62, 0.80);
// Light bends as it enters water: the sine of its angle to the surface's normal shrinks by this (1 / 1.33).
const float INTO_WATER = 0.75;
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
// A wave on the shore is a foot or two of clear water over pale sand, which lights it from below and shows through it: more
// of the floor's light gets into its face, less hangs in it, the light behind it is paler, it hides less of what is behind,
// and its ripples stand lower, by these shares. (Coloured as the reef's faces are, it was a band of emerald ruled along a
// pale sea, the more so the harder it blew.)
const float SHORE_FACE_LIT_OFF_FLOOR = 0.75;
const float SHORE_FACE_SCATTERS = 0.4;
const vec3 LIGHT_BEHIND_SHORE_WAVE = vec3(0.32, 0.52, 0.44);
const float FACE_HIDES = 0.95;
const float SHORE_FACE_HIDES = 0.6;
const float SHORE_FACE_RIPPLES = 0.25;
// And its face is this much darker than the water before it, or it would have no form.
const float SHORE_FACE_SHADE = 0.16;
// Foam turned away from the sun, and full to it.
const vec3 SHADED_FOAM = vec3(0.76, 0.85, 0.90);
const vec3 SUNLIT_FOAM = vec3(1.06);
// The white mass hides all that is behind it from the second of these, 0 to 1, and nothing at the first.
const vec2 SOLID_WHITE = vec2(0.5, 0.9);
// Fresh foam closes over the holes of its lace from this much of it, 0 to 1 (on the sand sheet; off it, from a little less).
const float FOAM_COVERS_FROM = 0.86;
// Between two tongues of its scalloped edge the foam ends so far off the beach (metres).
const float SCALLOPS_REACH = 1.3;
// Debug switch 3.
const vec3 PLAIN_WATER = vec3(0.03, 0.25, 0.50);

// ---- What the parts ask ----

// A screen's numbers as light and back, near enough and cheaply: light that is added to light is added as light. (Added in
// the screen's numbers, a fifth of the sky over dark water was hardly there.)
vec3 lightOf(vec3 onScreen) { return onScreen * onScreen; }
vec3 lightAsOnScreen(vec3 light) { return sqrt(max(light, 0.0)); }

// A distance off the beach as the distance it would be due south (alongReef in island-shape/shore.glsl), for a direction in
// which the reef has `share` of its full width.
float alongReefBy(float offshore, float share) {
  return min(offshore, REEF_BEGINS) + max(offshore - REEF_BEGINS, 0.0) / share;
}
#include "water-colour/functions/reading-pictures"
#include "water-colour/functions/reading-ripples"
#include "water-colour/functions/lace"
#include "water-colour/functions/bores"
#include "water-colour/functions/whitecap-foam"
#include "water-colour/functions/far-white-horses"
#include "water-colour/functions/swell-lines"
#include "water-colour/functions/lip"
#include "water-colour/functions/from-under-water"
#include "water-colour/functions/wave-in-the-mirror"

// ---- The colour, part by part ----

void colourTheWater() {
  #include "water-colour/left-out"
  #include "water-colour/this-point"
  #include "water-colour/lagoon"
  #include "water-colour/lying-foam"
  #include "water-colour/ripples"

  // From under water none of what follows shows: the surface is its underside alone.
  #ifdef WATER_SEEN_FROM_BELOW
  {
    #include "water-colour/from-under-water"
  }
  #else

  // ---- The water and its waves ----

  #include "water-colour/depth"
  // (WATER_STOPS_AFTER_...: six debug switches end the colouring here and at five places further on, and draw
  // what has been worked out so far as a rough colour, so that nothing before the place is left out and nothing
  // after it is worked out. Read with the frame rate, they say which part of the colouring costs the frames.)
  #ifdef WATER_STOPS_AFTER_DEPTH
  gl_FragColor = vec4(waterBodyColour(waterDepth * colouredAsDeep, 1.0, vec3(0.0)), 0.9);
  return;
  #endif
  #include "water-colour/water-shape"
  #include "water-colour/whitecaps"
  #include "water-colour/wave-face"
  #include "water-colour/lip"
  #include "water-colour/white-water"

  // ---- The wind, and which way the surface faces ----

  #include "water-colour/wind-on-water"
  #include "water-colour/swell-lines"
  #ifdef WATER_STOPS_AFTER_RIPPLES
  gl_FragColor = vec4(waterBodyColour(waterDepth * colouredAsDeep, 1.0, vec3(0.0))
    + vec3(surfaceSlope, slick * 0.2 + swellLineSide * 0.1) * 0.5, 0.9);
  return;
  #endif
  #include "water-colour/surface-tilt"

  // ---- What the surface mirrors ----

  #include "water-colour/mirrored-sky"
  #include "water-colour/mirrored-sun-and-moon"
  #ifdef WATER_STOPS_AFTER_MIRROR
  gl_FragColor = vec4(mix(waterBodyColour(waterDepth * colouredAsDeep, 1.0, vec3(0.0)),
    skyMirrored, fresnel) + glints, 0.9);
  return;
  #endif

  // ---- The water itself, and what shows through it ----

  #include "water-colour/looking-through"
  #include "water-colour/colour-of-the-water"
  #include "water-colour/what-is-behind"
  #include "water-colour/what-it-hides"
  #include "water-colour/laid-together"
  #ifdef WATER_STOPS_AFTER_COLOUR
  gl_FragColor = vec4(colour, opacity);
  return;
  #endif

  // ---- What is white on it ----

  #include "water-colour/far-white-horses"
  #include "water-colour/lagoon-shore-waves"
  #ifdef WATER_STOPS_AFTER_WHITE_HORSES
  gl_FragColor = vec4(mix(colour, vec3(1.0), clamp(windFoam + whiteCrests, 0.0, 1.0)), opacity);
  return;
  #endif
  #include "water-colour/whitecaps-laid-on"
  #include "water-colour/foam"
  #ifdef WATER_STOPS_AFTER_FOAM
  gl_FragColor = vec4(colour, opacity);
  return;
  #endif

  // ---- Haze, and what is seen last ----

  // haze towards the horizon, much less when looking down from high up
  float haze = 1.0 - exp(-cameraDistance * 0.00042 * (1.0 - 0.8 * clamp(towardsCamera.y, 0.0, 1.0)));
  colour = mix(colour, uSkyHorizon, haze);
  opacity = mix(opacity, 1.0, haze);
  #ifdef WATER_SHOWS_DEBUG_COLOURS
  #include "water-colour/debug-colours"
  #endif
  // (a dot's worth of noise: it breaks up the bands a smooth gradient shows in 8-bit colour)
  colour += (hash(gl_FragCoord.xy) - 0.5) * (2.0 / 255.0);
  if (uPictureDrawn > 0.5) {
    // (what a film of water on the sand leaves clear, and the foam does not cover)
    colour = colour * opacity + seenBehind * (1.0 - opacity);
    opacity = 1.0;
  }
  #ifdef WATER_STANDS_STEEP
  #include "water-colour/shade-before-white-water"
  #endif
  gl_FragColor = vec4(colour, opacity);
  #endif
}

void main() {
  colourTheWater();
  gl_FragColor.rgb = onTheScreen(gl_FragColor.rgb);
}
