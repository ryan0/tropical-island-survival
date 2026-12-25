// The colour of the ground: dry and wet sand, the stones, litter and low plants that lie on it inland, rock, the reef
// flat, and the light that the water lets through to the sea floor. This file is the order it is worked out in; each part
// is a file of ground-colour/, with the numbers to retune at its head.
//
// terrain-materials.ts puts this block, in braces, inside three.js's Lambert fragment shader just after <color_fragment>. It
// replaces diffuseColor.rgb outright, so three.js's lighting and shadows still apply to it; and it sets netOfLight,
// shadowFilledIn, sunPastBody and outOfShadow, which say what becomes of the sun's light (shaders/sunlight-under-water.ts).
// The parts are pieces of one long main(): each goes by names that the parts before it have set, and says which at its head.
//
// It is built as one of four programs. With INTO_SEA_PICTURE it is drawn for the picture of what is under the sea: there
// it finds which point the eye sees through the surface, and leaves out all that lies on dry land and nowhere else, which
// the sea never stands over. With ABOVE_STILL_SEA it draws ground no part of which is under the still sea, and leaves out
// the sea's floor; and with ON_DRY_LAND as well, ground that no water ever reaches, and leaves out the water's edge and wet
// sand too. With none of them it is drawn onto the screen.
//
// Needs from three.js: diffuseColor, and the ground's grit picture: the material's map, vUv, and texelColor (the map
//   already read at vUv). Only the map's green is grit: its red and blue are the slopes of the sea floor's sand
//   ripples (ground-grit.ts).
// Needs terrain-declarations.glsl, with the chunks it includes, and the defines that terrain-materials.ts writes.

// ---- Numbers that more than one part goes by ----
// (heights are metres above still sea level, depths metres of water, distances metres from the camera)

// Beyond this depth the sea floor is plain sand: it is only ever seen dimly, through the water or when diving.
const float PLAIN_FLOOR_DEPTH = 8.6;
const vec3 PLAIN_FLOOR_SAND = vec3(0.77, 0.72, 0.61);

// The band of heights that the water's edge wets: from this far under the still sea (and as much lower again as the
// lagoon's waves stand high) to this far above it. Below it nothing that waters-edge.glsl adds is anything but exactly
// nothing, and above it likewise: change these only with the numbers there, which they bound.
const float WETTED_FROM = -0.4;
const float WETTED_TO = 1.0;
// The beach's loose dry sand lies no higher than this.
const float LOOSE_SAND_TO = 2.1;

// Between these lengths of ground to a dot (m) the sand's finest grains go from as strong as at the hand to next to none.
const vec2 SAND_GRAINS_BETWEEN = vec2(0.0006, 0.0028);
// The way the wind's ripples march over dry sand: nearly the wind's own.
const vec2 WIND_RIPPLES_MARCH = vec2(0.94, 0.34);

// In a tree's shade a hollow or a stone has this much of the light side and dark side the sun gives it: the sky is lighter
// on one side than another, too, but not by much.
const float RELIEF_IN_SHADE = 0.25;
// Even solid reef keeps sand in its deepest holes: the most of a floor that is rock.
const float MOST_OF_A_REEF_IS_ROCK = 0.94;
// In a whole bed of stones or rubble a stone's rank stands for its height: how strongly that is shaded against the sun.
const float BED_RELIEF = 0.7;

// The share of the light left where the clouds let no sunlight through.
const float CLOUD_SHADOW_LIGHT = 0.45;
// How much of the grains' light and dark goes where the swash has washed the sand flat: the picture has small dents too, and
// on wet sand, which has none, they were a scatter of rice.
const float GRAINS_WASHED_FLAT = 0.85;
// How far a shadow on ground as bright as white is filled in by the light the ground round it throws back (sand is about
// 0.85 as bright, and turf 0.4).
const float GROUND_FILLS_SHADOWS = 0.5;

// ---- The point shown, and the pictures there ----

#include "ground-colour/point-shown"
#include "ground-colour/pictures-read"

// ---- Sand, the water's edge, and what lies on dry land ----

// How much more of the sun's light the ground takes for the way loose sand slopes there, less 1.
float sunOnSlopes = 0.0;
if (waterDepth > PLAIN_FLOOR_DEPTH) {
  diffuseColor.rgb = PLAIN_FLOOR_SAND;
} else {
  #include "ground-colour/dry-sand"
  #ifndef ON_DRY_LAND
  #include "ground-colour/waters-edge"
  #endif
  #ifndef INTO_SEA_PICTURE
  #include "ground-colour/tide-line"
  #endif
  diffuseColor.rgb = sand;
  if (height > -0.1) {
    #include "ground-colour/dry-land"
  }
}

// ---- Cloud shadows and grit ----

// The sun lamp is already dimmed by however much cloud stands between the sun and the camera (lights.ts); this adds the
// difference between here and there, so that a shadow's edge can be seen crossing the ground.
float sunThroughCloudHere = texture2D(uCloudShadeMap, xz / CLOUD_SHADE_SPAN_M + 0.5).r;
float lightHere = mix(CLOUD_SHADOW_LIGHT, 1.0, sunThroughCloudHere);
float lightAtCamera = mix(CLOUD_SHADOW_LIGHT, 1.0, texture2D(uCloudShadeMap, uCameraPosition.xz / CLOUD_SHADE_SPAN_M + 0.5).r);
diffuseColor.rgb *= lightHere / lightAtCamera;
diffuseColor.rgb *= 1.0 + (grit - GRAINS_WASHED_FLAT * wettedBySwash * grains) * 0.55;

netOfLight = sunOnSlopes;

// ---- The sea floor ----

#ifndef ABOVE_STILL_SEA
if (waterDepth > 0.0) {
  #include "ground-colour/reef-layout"
  #include "ground-colour/grass-bed"
  hard *= MOST_OF_A_REEF_IS_ROCK;
  #include "ground-colour/sea-sand"
  #include "ground-colour/rubble-and-rock"
  diffuseColor.rgb = sand;
  #include "ground-colour/light-on-sea-floor"
}
#endif

// ---- Shadows ----

// (the player's own, on the land and on the sea floor: shaders/shared/own-shadow.glsl)
sunPastBody = sunPastOwnBody(groundPoint);
// A shadow on the ground is not as dark as the sun's absence alone would make it: the sunlit ground round it throws light
// back into it, pale sand most of all. (In photographs the shade of a palm on coral sand is two thirds as light as the
// sand beside it. With nothing thrown back ours was a third as light, and blue.)
float groundsBrightness = dot(diffuseColor.rgb, vec3(1.0 / 3.0));
shadowFilledIn = max(shadowFilledIn, GROUND_FILLS_SHADOWS * groundsBrightness);

#if !defined( INTO_SEA_PICTURE ) && !defined( ABOVE_STILL_SEA )
#include "ground-colour/depth-lines"
#endif
