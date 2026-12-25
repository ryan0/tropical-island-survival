// What the sea does to the look of a thing under it, for an eye above the sea: all of it, and the sea's surface
// draws all of it (sea/water.frag.glsl), over a picture of what is under the sea (sea/under-water-picture.ts).
// The thing is in that picture as the light that reaches it leaves it (light-under-sea.glsl), with its depth
// beside its colour; the surface bends the picture, and by each thing's own depth greys it, puts the water's
// glow in front of it, and hides it in the water's colour by degrees.
//
// (There were once five rules for this in as many files: a tint painted on the ground and another on the rocks
// and coral, a veil in every material's fog, the surface's own, and the surface's guess at what lay behind it.
// A thing was hidden by the depth of the sand beside it, the rim of a pool was the edge of a lid, and when one
// rule was changed the others were not. docs/DECISIONS.md, 16.)
//
// Needs light-under-sea.glsl's numbers, which it includes.

#include "light-under-sea"

// The water has no colour of its own to be painted with: what is seen is light that has been through it. Some comes back
// up out of the deep, and is blue; and over that, where the floor is near, comes what the floor sends back, less what the
// water took of it on its way down and up again: the red within a metre or two, the green over ten, the blue last. (All
// three are light itself, and not the numbers of a screen. The first rule was a painted ramp, aqua over sand through
// turquoise to a blue with no red in it: a wave's face and the churned water behind it looked dyed.)
// (The deep's own light gathers with depth, so much of it a metre: all of it over a metre of water made the shallows sky
// blue. In photographs of water over coral sand their hue is 190 to 205 almost out to the horizon; ours was 220 to 238.
// docs/LOOK.md, "The shallows' colour".)
const vec3 LIGHT_OF_THE_DEEP = vec3(0.006, 0.026, 0.078);
const float DEEP_GATHERS = 0.3;
const vec3 LIGHT_OFF_THE_FLOOR = vec3(0.30, 0.44, 0.325);
const vec3 TAKEN_THERE_AND_BACK = vec3(0.74, 0.17, 0.11);
// What the water's colour is multiplied by when the sun is at the horizon (full daylight leaves it as it is),
// and the share of it that goes with the night. (Dark, and nearly without a colour: in photographs of a sunset the water
// beside the sun's path has a chroma of 0.01 to 0.02. With its blue kept, it looked dyed, and lit from within.)
const vec3 LOW_SUN_WATER_TINT = vec3(0.40, 0.28, 0.28);
const float NIGHT_TAKES_FROM_WATER = 0.82;
// How many metres of clear water hide two thirds of what is behind them (half as many hide a fifth, twice as
// many nearly all). It goes by degrees, with no depth at which the water turns solid.
const float HIDES_BY_METRES = 8.0;
// A thing under more than a little water is greyer than it is, however clear the water: the grey comes in over
// this depth (m, from where the sea's tint begins), and is this colour for a white thing.
const float GREYED_BY_DEPTH = 0.5;
const vec3 GREY_UNDER_WATER = vec3(1.04, 1.04, 1.02);
// And the water's own glow lies in front of it: its colour, how fast it comes in with depth (a metre; the blue slowest,
// as above), and how bright it is beside the water's own colour in the same light.
const vec3 GLOW_OF_THE_WATER = vec3(0.0, 0.078, 0.125);
const vec3 GLOW_COMES_IN = vec3(0.9, 0.9, 0.28);
const float GLOW_IN_FULL_LIGHT = 1.12;

// Light as a screen's numbers, which is how all colours here are kept.
vec3 asOnScreen(vec3 light) {
  return pow(max(light, 0.0), vec3(1.0 / 2.2));
}

// The water's own colour over a floor so many metres under it. (By the depth, not by how far the light runs
// through the water at a slant: a lagoon is one colour from the beach and from above it.) offTheFloor: how much of the
// floor's light gets here, 1 on level water. scattered: light sent back by what hangs in the water.
vec3 waterBodyColour(float metres, float offTheFloor, vec3 scattered) {
  return asOnScreen(LIGHT_OF_THE_DEEP * (1.0 - exp(-metres * DEEP_GATHERS)) + scattered
    + offTheFloor * LIGHT_OFF_THE_FLOOR * exp(-metres * TAKEN_THERE_AND_BACK));
}

// What that colour is multiplied by in this light. daylight: 0 with the sun at the horizon to 1 by day. night: 0
// by day to 1 at night. (The square: a low sun's light glances off the sea, and little of it goes in to colour the water.)
vec3 waterInThisLight(float daylight, float night) {
  return mix(LOW_SUN_WATER_TINT, vec3(1.0), daylight * daylight) * (1.0 - NIGHT_TAKES_FROM_WATER * night);
}

// The share of what is behind so many metres of water that the water hides. cloudiness: 1 for clear water, more
// where it is churned up.
float hiddenByWater(float metres, float cloudiness) {
  float veils = metres / HIDES_BY_METRES;
  return 1.0 - exp(-cloudiness * veils * veils);
}

// A thing's colour as it shows through the water over it, before the water hides it. colour: the thing as the
// picture of what is under the sea holds it. depth: how far under the still sea it lies. greys: the share of it
// that goes to grey in water deep enough. light: how bright the water's own light is (waterInThisLight and the
// clouds' shadow, with the daylight).
vec3 seenDownThroughWater(vec3 colour, float depth, float greys, vec3 light) {
  float tintDepth = max(depth - SEA_TINT_STARTS, 0.0);
  // (The grey keeps the cast of the light that reached the thing: it is the thing's brightness before the water
  // took the red from that light, with the red taken again.)
  vec3 lightLeft = exp(-tintDepth * SEA_TAKES_A_METRE);
  vec3 greyed = dot(colour / max(lightLeft, 0.02), vec3(0.3, 0.5, 0.2)) * GREY_UNDER_WATER * lightLeft;
  vec3 seen = mix(colour, greyed, greys * smoothstep(0.0, GREYED_BY_DEPTH, tintDepth));
  return seen + GLOW_OF_THE_WATER * (1.0 - exp(-tintDepth * GLOW_COMES_IN)) * GLOW_IN_FULL_LIGHT * light;
}
