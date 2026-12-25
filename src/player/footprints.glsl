// A footprint in the sand (prints-in-sand.ts): how much more or less light the sand in it takes than the level sand it was
// pressed into (world/ground-light-material.ts). In a palm's shadow it has no light side and no dark one. (A print painted
// over the sand in a colour of its own was a pale disc by night.)

uniform sampler2D uPrints;    // slopes and depths (footprint-picture.ts)
uniform sampler2D uGroundNoise;
uniform sampler2D uShoreNow;    // the swash as it stands now (sea/swash-picture.ts)
uniform vec3 uSunDirection;
uniform vec3 uMoonDirection;
uniform float uTime;
uniform float uStepsTaken;    // steps since the start, and the share of the next: a print's age is counted by it

varying vec2 vOnCard;    // across the foot and along it, 0 to 1
varying vec2 vHeading;    // the way its toes point (x, z)
varying vec4 vPrint;    // which picture of dry sand; 1 for a right foot and -1 for a left; its number; when the swash reached it
varying vec3 vPrintPlace;
varying vec3 vPrintMiddle;

const float FULL_CIRCLE = 6.2831853;

float groundNoise(vec2 p) {
  return texture2D(uGroundNoise, p * (1.0 / GROUND_NOISE_PERIOD)).r;
}
float patternShown(float cellsAMetre) {
  return 1.0;
}
#include "../world/swash-edge"

// No two prints alike: each print's picture is pulled about by the noise of the place it lies in, so many cells to a
// metre, and by so much of the card.
const float PULLED_CELLS = 13.0;
const vec2 PULLED_BY = vec2(0.10, 0.06);
// The slopes are lit as the loose sand's round them (terrain-colour.glsl): by no lower a lamp than this, and with none of
// them quite without its light, for the lit sand all round throws some in: more of it with the lamp low, which is between
// these heights.
const float LOWEST_LAMP = 0.26;
const vec2 LOW_LAMP = vec2(0.28, 0.5);
const float DARKEST = 0.34;
const float DARKEST_IN_LOW_LIGHT = 0.52;
const float BRIGHTEST = 1.5;
const float BRIGHTEST_IN_LOW_LIGHT = 1.3;
// The rim's own shadow lies in the hollow: it is looked for so far towards the lamp, in five steps (metres), its edge is
// so soft (metres of height), and it takes this share of the lamp's light.
const float RIM_SHADOW_REACHES = 0.085;
const float RIM_SHADOW_SOFT = 0.005;
const float RIM_SHADOW_TAKES = 0.64;
const float RIM_SHADOW_TAKES_IN_LOW_LIGHT = 0.46;
// A hollow so deep (metres) sees so much less of the sky.
const float HOLLOW_SEES_LESS_SKY = 0.36;
const float DEEP_HOLLOW = 0.026;

// Which of the pictures this print shows: sandAt sets it.
float pictureShown = 0.0;

vec4 printAt(vec2 onCard) {
  float across = vPrint.y > 0.0 ? onCard.x : 1.0 - onCard.x;
  return texture2D(uPrints, vec2((pictureShown + clamp(across, 0.01, 0.99)) / PRINTS_ABREAST, onCard.y));
}
float heightAt(vec2 onCard) {
  return (printAt(onCard).b * 2.0 - 1.0) * DEEPEST;
}

// 1 where no sheet of the swash lies over the print now, 0 under one. And where the swash has wetted the sand, as that is
// drawn, the print shows the picture of one in wet sand: all of it, by where its middle lies.
float clearOfSwash() {
  pictureShown = vPrint.x;
#ifdef SWASH_KEPT
  vec2 middle = vPrintMiddle.xz;
  float roundTheShore = atan(middle.y, middle.x) / FULL_CIRCLE + 0.5;
  vec4 shore = texture2D(uShoreNow, vec2(roundTheShore, SWASH_ROW_OF_SHORE));
  vec4 sheet = texture2D(uShoreNow, vec2(roundTheShore, SWASH_ROW_OF_SHEET));
  vec4 next = texture2D(uShoreNow, vec2(roundTheShore, SWASH_ROW_OF_NEXT_SHEET));
  float wetTo = texture2D(uShoreNow, vec2(roundTheShore, SWASH_ROW_OF_TRACE)).w;
  float onOceansBeach = smoothstep(-0.7, -0.4, (length(middle) - shore.r - SHORE_ROUND_FROM) / shore.b);
  float strays = (1.0 - STRAYS_DOWN_THE_SAND) / BEACH_RISES;
  vec2 outwards = normalize(middle);
  vec2 alongTheEdge = vPrintPlace.xz + outwards * vPrintPlace.y * strays;
  float edge = max(sheetEdgeAt(alongTheEdge, sheet.x, sheet.w), sheetEdgeAt(alongTheEdge, next.x, next.w));
  float wetEdge = sheetEdgeAt((middle + outwards * vPrintMiddle.y * strays) * 0.5, wetTo, 0.0);
  if (onOceansBeach > 0.5 && vPrintMiddle.y < wetEdge) pictureShown = PICTURE_IN_WET_SAND;
  return 1.0 - onOceansBeach * smoothstep(-0.012, 0.004, edge - vPrintPlace.y);
#else
  return 1.0;
#endif
}

// What the sand here is to be multiplied by, given how much of the lamp's light and of the sky's falls on it.
vec3 changedLight(vec3 fromLamp, vec3 fromSky) {
  vec2 pulled = vec2(groundNoise(vPrintPlace.xz * PULLED_CELLS), groundNoise(vPrintPlace.xz * PULLED_CELLS + 23.0)) - 0.5;
  vec2 onCard = vOnCard + pulled * PULLED_BY;
  vec2 toTheRight = vec2(-vHeading.y, vHeading.x);
  float shown = clearOfSwash();
  vec4 print = printAt(onCard);

  float stepsAgo = uStepsTaken - vPrint.z;
  float left = 1.0 - smoothstep(PRINTS_KEPT - PRINTS_FADE_OVER, PRINTS_KEPT - 1.0, stepsAgo);
  left *= 1.0 - smoothstep(0.0, WASHED_AWAY_IN, uTime - vPrint.w);
  left *= shown;

  vec2 onPicture = (print.rg * 2.0 - 1.0) * STEEPEST;
  vec2 slope = left * (onPicture.x * vPrint.y * toTheRight + onPicture.y * vHeading);
  float height = left * (print.b * 2.0 - 1.0) * DEEPEST;

  vec3 lamp = uSunDirection.y > 0.0 ? uSunDirection : uMoonDirection;
  float lampUp = max(lamp.y, LOWEST_LAMP);
  // (The page's colours are as a screen shows them, where half the light is seven tenths of the number: hence the root.)
  float lowLight = 1.0 - smoothstep(LOW_LAMP.x, LOW_LAMP.y, lamp.y);
  float onSlope = clamp(sqrt(max(1.0 - dot(slope, lamp.xz) / lampUp, 0.0)),
    mix(DARKEST, DARKEST_IN_LOW_LIGHT, lowLight), mix(BRIGHTEST, BRIGHTEST_IN_LOW_LIGHT, lowLight));

  // Back towards the lamp along the ground, on the card.
  float level = max(length(lamp.xz), 1e-3);
  vec2 towardsLamp = lamp.xz / level;
  vec2 stepOnCard = vec2(dot(towardsLamp, toTheRight), dot(towardsLamp, vHeading)) / CARD_COVERS * RIM_SHADOW_REACHES;
  float rises = lampUp / level * RIM_SHADOW_REACHES;
  float over = -1.0;
  over = max(over, heightAt(onCard + stepOnCard * 0.10) - rises * 0.10);
  over = max(over, heightAt(onCard + stepOnCard * 0.24) - rises * 0.24);
  over = max(over, heightAt(onCard + stepOnCard * 0.42) - rises * 0.42);
  over = max(over, heightAt(onCard + stepOnCard * 0.66) - rises * 0.66);
  over = max(over, heightAt(onCard + stepOnCard) - rises);
  float rimShadow = left * smoothstep(0.0, RIM_SHADOW_SOFT, left * over - height);

  float sky = 1.0 + HOLLOW_SEES_LESS_SKY * clamp(height / DEEP_HOLLOW, -1.0, 0.0);
  vec3 levelSand = max(fromLamp + fromSky, vec3(1e-3));
  float pastRim = 1.0 - rimShadow * mix(RIM_SHADOW_TAKES, RIM_SHADOW_TAKES_IN_LOW_LIGHT, lowLight);
  return (fromLamp * onSlope * pastRim + fromSky * sky) / levelSand;
}
