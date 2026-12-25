// One step of the picture of the foam (foam-picture.ts): from the picture as it was, what each dot of it holds now.
//
// A dot holds: how thick foam lies there, 0 to 1 (red); how full of bubbles the water under it is, 0 to 1 (green); and
// how far the water has carried that foam since it was made, along the shore and outwards, in metres (blue, alpha).
// The dots themselves stay where they are: what is carried is the lace the foam is drawn in, by the sea's shader. So
// nothing is smeared by being moved again and again, and where one part of the water goes faster than its neighbour the
// lace between them is drawn out into streaks, as foam on the sea is. The sea's ripples are read by it too.
//
// Needs the wave model's defines (see waves.glsl), those of foam-picture-place.glsl, and FOAM_DOTS (across, down).

uniform sampler2D uFoamBefore;    // the picture as it was
uniform float uTime;    // seconds on the clock the waves run by
uniform float uStep;    // the seconds since the picture before
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)
uniform float uFoamCentreBefore;    // the middle of the stretch of shore it held (a direction)
uniform float uStartsAfresh;    // 1: there is no picture before this one, or none to be gone by

#include "waves"
#include "foam-picture-place"
#include "../shaders/shared/noise"

// Foam comes to its full thickness over a few tenths of a second where it is being made, and goes thin again by so
// much a second: the first where it lasts, the second where it goes first, by patches some metres across.
const float FOAM_GATHERS = 7.0;
const vec2 FOAM_GOES = vec2(0.10, 0.30);
const float FOAM_PATCHES_ACROSS = 4.5;
// Thick foam goes this many times sooner than thin: the big bubbles on top burst within a second or two.
const float THICK_FOAM_GOES = 2.6;
// The bubbles rise out of the water by so much a second, and spread a little as they go.
const float BUBBLES_GO = 0.26;
const float BUBBLES_SPREAD = 0.35;
// White water carries the foam on its front along with it by this much of its own speed.
const float FRONT_CARRIES = 0.45;
// What was carried is let go as new foam is made.
const float CARRIED_LET_GO = 9.0;
// And water draws its neighbours along: how far it was carried evens out by so much a step with the dots round it, and
// is forgotten by so much a second. (Each spot by itself, a wave's crest carried it a little further than the trough let it
// back, by its own depth, for as long as the game ran: within minutes two sides of a rock's rim were metres apart, and the
// ripples between them were drawn out like combed hair: docs/DECISIONS.md, 131.)
const float CARRIED_SPREADS = 0.5;
const float CARRIED_FORGOTTEN = 0.07;

// The foam that the groundswell's last two waves left here, for a dot that holds none of its own yet: how thick, by
// how long ago each went by and how white it was then.
float leftByWave(float wavesGoneBy, float ago, float fullSize, float th, float depthForWhite, vec4 sinceCrossings) {
  float waveSize = sizeAlongCrest(fullSize * setShare(wavesGoneBy, MAIN_SWELL_VARIETY), th + PEAKS_SHIFT * wavesGoneBy,
    MAIN_SWELL_VARIETY);
  float breakingDepth = breakingDepthOf(waveSize);
  float breakerHeight = breakerHeightOf(breakingDepth);
  float brokeAgo =
    sinceCrossing(sinceCrossings.x, sinceCrossings.y, sinceCrossings.z, sinceCrossings.w, breakingDepth);
  float height = whiteWaterHeight(breakerHeight, brokeAgo);
  float wasWhite = whiteWaterAt(brokenAt(stageOf(brokeAgo, lipFallSeconds(breakerHeight))), height, depthForWhite);
  return wasWhite * smoothstep(0.05, 0.30, height) * exp(-ago * mix(FOAM_GOES.x, FOAM_GOES.y, 0.5));
}

vec4 leftByWavesGoneBy(vec2 p, float th, float offBeach, vec4 seaFloor) {
  vec4 sinceCrossings = texture2D(uBreakTimes, p / SEA_PICTURE_SPAN + 0.5);
  float fullSize = MAIN_SWELL_SIZE * uSwellStrengths.x * swellReaching(th, offBeach)
    * swellComesRound(th, MAIN_SWELL_TOWARDS) * alongShoreSwing(th, uTime, MAIN_SWELL_VARIETY);
  float turns = (uTime - dot(p, MAIN_SWELL_TOWARDS) / OPEN_SEA_SPEED - seaFloor.x) / MAIN_SWELL_PERIOD + 0.5;
  float depthForWhite = depthForWhiteAt(p, seaFloor.z);
  // (the last wave whose crest has gone by)
  float last = floor(turns - 0.5);
  float ago = (turns - 0.5 - last) * MAIN_SWELL_PERIOD;
  float foam = max(leftByWave(last, ago, fullSize, th, depthForWhite, sinceCrossings),
    leftByWave(last - 1.0, ago + MAIN_SWELL_PERIOD, fullSize, th, depthForWhite, sinceCrossings));
  return vec4(foam, foam * exp(-ago * BUBBLES_GO), 0.0, 0.0);
}

void main() {
  vec2 onPicture = gl_FragCoord.xy / FOAM_DOTS;
  // The spot of the sea this dot holds: of all the spots round the atoll that it could, the one in the stretch held.
  float alongPicture = fract(onPicture.x - uFoamCentre * FOAM_TIMES_ROUND / FULL_TURN + 0.5) - 0.5;
  float th = uFoamCentre + alongPicture * FULL_TURN / FOAM_TIMES_ROUND;
  float offshore = onPicture.y * FOAM_ACROSS - FOAM_UP_BEACH;
  vec2 outwards = vec2(cos(th), sin(th));
  vec2 p = outwards * (islandR(th) + offshore);

  vec4 seaFloor = texture2D(uSeaFloor, p / SEA_PICTURE_SPAN + 0.5);
  vec4 sea = swellsF(p, uTime);
  float made = foamBeingMade(sea.y);

  // Was this spot in the stretch held before?
  float cameFrom = fract((th - uFoamCentreBefore) / FULL_TURN + 0.5) - 0.5;
  float wasHeld = step(abs(cameFrom) * FOAM_TIMES_ROUND, 0.5 - 2.0 / FOAM_DOTS.x) * (1.0 - uStartsAfresh);
  vec4 before = texture2D(uFoamBefore, onPicture);
  if (wasHeld < 0.5) before = leftByWavesGoneBy(p, th, offBeachOf(shoreH(p.x, p.y)), seaFloor);

  float foam = before.r;
  float bubbles = before.g;
  vec2 carried = before.ba;

  // It thins, in some patches sooner than in others; the bubbles go, and spread.
  float patches = smoothstep(0.35, 0.65, noise(p / FOAM_PATCHES_ACROSS + 3.7));
  foam *= exp(-uStep * mix(FOAM_GOES.x, FOAM_GOES.y, patches) * mix(1.0, THICK_FOAM_GOES, smoothstep(0.6, 0.95, foam)));
  vec2 aDot = 1.0 / FOAM_DOTS;
  vec4 allRound = 0.25 * (texture2D(uFoamBefore, onPicture + vec2(aDot.x, 0.0))
    + texture2D(uFoamBefore, onPicture - vec2(aDot.x, 0.0)) + texture2D(uFoamBefore, onPicture + vec2(0.0, aDot.y))
    + texture2D(uFoamBefore, onPicture - vec2(0.0, aDot.y)));
  float spreads = wasHeld * min(uStep * 60.0, 1.0);
  bubbles = mix(bubbles, allRound.g, BUBBLES_SPREAD * spreads);
  bubbles *= exp(-uStep * BUBBLES_GO);
  carried = mix(carried, allRound.ba, CARRIED_SPREADS * spreads) * exp(-uStep * CARRIED_FORGOTTEN);

  // The water carries it: towards the shore under a crest and back under a trough, by how high the water stands for
  // its depth; and on the front of white water along with that.
  float speed = swellSpeed(seaFloor.z);
  float deep = max(seaFloor.z, 0.15);
  float inwards = clamp(sea.x / (deep + max(sea.x, 0.0)), -0.35, 0.8) * speed + made * FRONT_CARRIES * speed;
  carried.y -= inwards * uStep;

  // And where it is being made it is new.
  float gathers = 1.0 - exp(-uStep * FOAM_GATHERS * made);
  foam = max(foam, mix(foam, made, gathers));
  bubbles = max(bubbles, mix(bubbles, made, gathers));
  carried *= exp(-uStep * CARRIED_LET_GO * made);

  gl_FragColor = vec4(foam, bubbles, carried);
}
