// One picture of all the clouds in the sky (see sky-pictures.ts). Each dot is a direction: across = bearing, up =
// elevation (finer near the horizon). The shader walks out along that direction through the cloud field, adding
// up the cloud it passes, how much light reaches each bit of it, and how much haze lies in front. Distances in km.
//
// What the picture holds for each direction (each part already multiplied by how much of it shows through nearer
// cloud):
//   red     sunlit cloud, divided by BRIGHTEST_SUNLIT
//   green   cloud lit by the sky
//   blue    cloud lost in haze
//   alpha   how much the clouds hide of what is behind them
//
// Needs
//   uLightDirection   the unit vector towards the sun (towards the moon at night)
//   uPictureSize      the size of the picture, in dots
// the cloud field (cloud-field.glsl) with its own uniforms and defines (among them EARTH_CURVE, CLOUD_BASE and HIGHEST_TOP),
// hash from the noise chunk, and distanceUpTo (distance-up-to.glsl).

uniform vec3 uLightDirection;
uniform vec2 uPictureSize;

#include "../shaders/shared/turns"
#include "../shaders/shared/noise"
#include "cloud-field"
#include "distance-up-to"
#include "sky-picture-layout"

// The walk gives up this far out.
const float FURTHEST_WALKED = 105.0;
// The walk out: this many steps, each walked in this many parts where cloud may be. (Twice as many readings, 64 by 6,
// drew clouds nobody could tell from these at twice the size, and took this card a tenth of every frame longer; fewer
// again, 40 by 3, and the edges of the clouds crumble.)
const int STEPS_OUT = 48;
const int PARTS_OF_A_STEP = 4;
// The walk from a bit of cloud towards the sun: this many steps, the first about this long, each the next this
// many times longer.
const int STEPS_TO_SUN = 6;
const float FIRST_STEP_TO_SUN = 0.07;
const float STEP_TO_SUN_GROWTH = 1.8;
// How much a km of full cloud hides of what is behind it, and how much it dims the sunlight passing through it.
const float CLOUD_OPACITY = 16.0;
const float SUNLIGHT_OPACITY = 5.0;
// How much of the light gets into the creases between a cloud's fine lumps.
const float CREASE_LIGHT = 0.5;
// The light that has bounced about inside a cloud, beside the straight beam's; and what share of it at sunset.
const float BOUNCED_LIGHT = 0.76;
const float BOUNCED_AT_SUNSET = 0.4;
// The depth of air in which cloud is lost in haze.
const float HAZE_DEPTH = 70.0;
// Once only this much shows through the clouds, nothing further away is worth walking to.
const float NEARLY_HIDDEN = 0.012;
// The cirrus: one thin sheet this high up, drifting this many times as fast as the cloud field.
const float CIRRUS_HEIGHT = 9.0;
const float CIRRUS_DRIFT = 7.5;
// It is drawn out into fibres: the weather map's streaks again, over this many km along them and across them, at
// two sizes. They bend by up to about this many km (by three times as much they curled like marbled paper), and
// go by degrees to their own mean between these two distances, where a dot of the sky's picture spans several.
const vec2 CIRRUS_FIBRES_REPEAT = vec2(26.0, 9.0);
const vec2 CIRRUS_FINE_FIBRES_REPEAT = vec2(11.0, 4.0);
const float CIRRUS_FIBRES_BEND = 1.5;
const vec2 CIRRUS_FIBRES_BLUR = vec2(30.0, 90.0);
// How opaque the sheet is between its fibres, and how much more on them.
const vec2 CIRRUS_OPACITY = vec2(0.14, 0.75);
// Patches this many km apart are broken across into ripples: the fine lumps' picture spread over so many km.
// (Rippled all over, in lumps of one size, the whole sheet was a net.)
const float CIRRUS_PATCHES = 60.0;
const vec2 CIRRUS_RIPPLES_REPEAT = vec2(9.0, 4.5);
const float CIRRUS_RIPPLED = 0.7;
const float CIRRUS_BRIGHTEST = 1.5;
// The brightest that sunlit cloud gets (1 + 1.3, where the forward scatter is strongest): red is divided by it
// to fit in the picture.
const float BRIGHTEST_SUNLIT = 2.3;

// How much cloud lies between p and the sun: STEPS_TO_SUN steps towards it, each longer than the last.
float cloudTowardsSun(vec3 p, float firstStep) {
  vec3 onTheWay = p;
  float stepLength = firstStep;
  float cloudPassed = 0.0;
  for (int i = 0; i < STEPS_TO_SUN; i++) {
    onTheWay += uLightDirection * stepLength;
    cloudPassed += cloudAt(onTheWay, weatherAt(onTheWay), false).x * stepLength;
    stepLength *= STEP_TO_SUN_GROWTH;
  }
  return cloudPassed;
}

void main() {
  // The direction this dot shows.
  vec2 uv = gl_FragCoord.xy / uPictureSize;
  float bearing = (uv.x - 0.5) * FULL_TURN;
  float elevation = elevationOfRow(uv.y);
  vec3 direction = vec3(cos(bearing) * cos(elevation), sin(elevation), sin(bearing) * cos(elevation));

  // Where the line of sight enters the cloud layer and where it leaves it (or gives up, FURTHEST_WALKED out).
  float curve = (1.0 - direction.y * direction.y) * EARTH_CURVE;
  float entersAt = distanceUpTo(CLOUD_BASE, direction.y, curve);
  float leavesAt = min(distanceUpTo(HIGHEST_TOP, direction.y, curve), FURTHEST_WALKED);

  // STEPS_OUT steps, each a fixed fraction longer than the last (far cloud is small on the screen and needs no
  // finer); where the weather map says cloud may be, each is walked in PARTS_OF_A_STEP. The walk starts at a
  // different point of the first step on every dot so that the steps do not show as bands.
  float stepGrowth = pow(leavesAt / entersAt, 1.0 / float(STEPS_OUT));
  // (Of every four dots that touch, each starts in a quarter of its own, by chance within it: the sky blends
  // them as it reads them, and by chance alone what was left was a grain like rain.)
  vec2 inFour = mod(floor(gl_FragCoord.xy), 2.0);
  float quarter = 0.25 * (2.0 * abs(inFour.x - inFour.y) + inFour.y);
  float partsOffset = quarter + 0.25 * hash(gl_FragCoord.xy + uFieldPlace.w);
  float startsPartway = fract(quarter + 0.5) + 0.25 * hash(gl_FragCoord.yx * 1.3 + uFieldPlace.w);
  float stepStart = entersAt * pow(stepGrowth, startsPartway - 1.0);

  // (The low sun's light is spent before it has bounced far into a cloud: at sunset a cloud's body is slate, and
  // only its edges burn.)
  float bounces = BOUNCED_LIGHT * mix(BOUNCED_AT_SUNSET, 1.0, smoothstep(0.02, 0.35, uLightDirection.y));

  // Cloud scatters light mostly onward: brighter looking towards the sun through thin cloud.
  float forwardScatter = 1.0 + 1.3 * pow(max(dot(direction, uLightDirection), 0.0), 5.0);

  // The walk out.
  vec3 gathered = vec3(0.0);
  float showsThrough = 1.0;
  for (int i = 0; i < STEPS_OUT; i++) {
    float stepLength = stepStart * (stepGrowth - 1.0);
    vec3 stepMiddle = direction * (stepStart + 0.5 * stepLength);
    vec2 weatherOfStep = weatherAt(stepMiddle);
    float heightAtStepStart = direction.y * stepStart + stepStart * stepStart * curve;
    if (weatherOfStep.x > 0.01 && heightAtStepStart < weatherOfStep.y) {
      float partLength = stepLength / float(PARTS_OF_A_STEP);
      for (int j = 0; j < PARTS_OF_A_STEP; j++) {
        vec3 p = direction * (stepStart + partLength * (float(j) + partsOffset));
        // (the weather read afresh at every point: one reading a step shows as rings)
        vec3 cloudHere = cloudAt(p, weatherAt(p), true);
        if (cloudHere.x > 0.003) {
          // (the steps towards the sun are of a length that varies from dot to dot, or they show as rings)
          float stepsVary = 0.55 + 0.9 * fract(quarter + 0.25 * hash(gl_FragCoord.xy * 1.7 + float(j) * 13.1
            + uFieldPlace.w) + 0.382 * float(j));
          float depthTowardsSun = cloudTowardsSun(p, FIRST_STEP_TO_SUN * stepsVary) * SUNLIGHT_OPACITY;
          float straightBeam = exp(-depthTowardsSun);
          // (light that has bounced about inside the cloud gets much deeper than a straight beam)
          float bouncedLight = bounces * exp(-depthTowardsSun * 0.22);
          // (and less of any light gets into the creases between a cloud's lumps, which the walk towards the sun
          // is too coarse to find: it is they that make a cauliflower of it)
          // (cloudAt says which lumps are large enough to see from here; furthest off, none are)
          float creasesShow = 1.0 - smoothstep(60.0, 95.0, stepStart);
          float outOfCrease = 1.0 - (1.0 - CREASE_LIGHT) * creasesShow * (1.0 - smoothstep(0.15, 0.6, cloudHere.z));
          float sunlit = max(straightBeam, bouncedLight) * forwardScatter * outOfCrease;
          float skylit = (0.5 + 0.5 * cloudHere.y) * outOfCrease;
          float opacity = 1.0 - exp(-CLOUD_OPACITY * cloudHere.x * partLength);
          float haze = 1.0 - exp(-stepStart / HAZE_DEPTH);
          float clearOfHaze = 1.0 - haze;
          vec3 lightParts = vec3(clearOfHaze * sunlit / BRIGHTEST_SUNLIT, clearOfHaze * skylit, haze);
          gathered += showsThrough * opacity * lightParts;
          showsThrough *= 1.0 - opacity;
        }
      }
      if (showsThrough < NEARLY_HIDDEN) break;
    }
    stepStart *= stepGrowth;
  }

  // Cirrus, CIRRUS_HEIGHT up: one thin sheet of streaks (drifting faster, as high cloud does).
  if (showsThrough > NEARLY_HIDDEN) {
    float toCirrus = distanceUpTo(CIRRUS_HEIGHT, direction.y, curve);
    vec2 cirrusPoint = (direction * toCirrus).xz - uFieldPlace.xy * CIRRUS_DRIFT;
    // (the weather map's alpha read at two sizes: broad streaks and fine ones)
    float broadStreaks = texture2D(uWeatherMap, cirrusPoint / 110.0).a;
    float fineStreaks = texture2D(uWeatherMap, cirrusPoint / 31.0 + 0.37).a;
    float streaks = broadStreaks * 0.62 + fineStreaks * 0.38;
    float haze = 1.0 - exp(-toCirrus / HAZE_DEPTH);
    float clearOfHaze = 1.0 - haze;
    // (at sunset its fibres and ripples are what the whole sky's colour is in)
    vec2 broadly = readShapeNoise(vec3(cirrusPoint / CIRRUS_PATCHES, 0.7)).rg;
    vec2 fibrePoint = cirrusPoint + (broadly - 0.5) * CIRRUS_FIBRES_BEND;
    float fibres = texture2D(uWeatherMap, fibrePoint / CIRRUS_FIBRES_REPEAT).a * 0.6
      + texture2D(uWeatherMap, fibrePoint / CIRRUS_FINE_FIBRES_REPEAT + 0.6).a * 0.4;
    fibres = mix(smoothstep(0.25, 0.8, fibres), 0.45,
      smoothstep(CIRRUS_FIBRES_BLUR.x, CIRRUS_FIBRES_BLUR.y, toCirrus));
    float ripples = readShapeNoise(vec3(fibrePoint / CIRRUS_RIPPLES_REPEAT, 0.3)).g;
    fibres *= mix(1.0, 1.7 * ripples, CIRRUS_RIPPLED * smoothstep(0.35, 0.65, broadly.r));
    float opacity = smoothstep(0.5, 0.85, streaks) * (CIRRUS_OPACITY.x + CIRRUS_OPACITY.y * fibres)
      * smoothstep(0.05, 0.6, uCloudCover);
    // (it is thin: before the sun it is bright, and not a white sheet)
    float throughSheet = 0.8 * min(forwardScatter, CIRRUS_BRIGHTEST);
    vec3 lightParts = vec3(clearOfHaze * throughSheet / BRIGHTEST_SUNLIT, clearOfHaze, haze);
    gathered += showsThrough * opacity * lightParts;
    showsThrough *= 1.0 - opacity;
  }

  gl_FragColor = vec4(gathered, 1.0 - showsThrough);
}
