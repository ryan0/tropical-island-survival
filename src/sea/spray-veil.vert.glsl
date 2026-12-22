// The spray that flies off white water, as three ribbons along it. Two stand on the tumbling mass, rooted inside it, and
// lean back over it as the wave runs on from under what it has thrown up; the third stands at its foot, where a lip
// comes down and where the mass runs over the water before it. They give the mass the torn, soft outline that a surface
// cannot have. (Without them the white water ended in a line above and below, like something moulded.)
//
// Each corner holds the unit vector outwards from the atoll's centre (x, z), and in y which of the ribbons it is on and
// how high up it: 0 to 1 on the front one of the two, 2 to 3 on the rear one, 4 to 5 on the one at the foot.
//
// Needs the wave model's defines (see waves.glsl) and those of crest-place.glsl, breaker-state.glsl and
// breaker-front.glsl. RULES (docs/DEVICE_NOTES.md) as for breaker.vert.glsl.

uniform float uTime;    // seconds on the clock the waves run by
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)
uniform sampler2D uBreakerShapes;    // the front's cross-sections (breaker-shapes.ts)
uniform sampler2D uBillows;    // the billows of white water (billows-picture.ts)

varying float vUpVeil;    // how high up the veil, 0 at its root to 1 at its top
varying float vThick;    // how thick it is here, 0 to 1, and more where a lip has just landed
varying vec2 vOnVeil;    // (the direction from the atoll's centre; metres up the veil)

#include "waves"
#include "crest-place"
#include "breaker-state"
#include "billows"
#include "../shaders/shared/noise"
#include "breaker-front"

// Where the two stand on the wave's front (a share of the strip, as FRONT_LIES): on the white mass's top, and behind it.
const vec2 VEILS_STAND_AT = vec2(0.585, 0.70);
// In wave heights: how far inside the mass a veil is rooted, how high over it it rises, here and there up to so much
// higher, and how far back its top leans.
const float VEIL_ROOTED = 0.12;
const vec2 VEIL_RISES = vec2(0.42, 1.0);
// As the lip lands - from the first of these stages of the wave's breaking, at its most at the second, over by the
// third - the veil at the foot is the burst it throws up, as high as the wave and higher. (It hides the fold where the
// falling sheet becomes the white mass. It stands ahead of the mass all the while: one that sank back into it was cut
// off in a straight line where the mass came through it.) After that it is a low splash, thrown a little forwards.
const vec3 LIP_LANDS = vec3(0.92, 1.35, 2.4);
const float FOOT_STANDS_AT = 0.13;
const float FOOT_AHEAD = -0.08;
const vec2 BURST_RISES = vec2(0.45, 1.05);
const float BURST_THICK = 0.95;
const vec2 SPLASH_RISES = vec2(0.10, 0.42);
const float SPLASH_LEANS = -0.35;
const float SPLASH_THICK = 0.72;
// (where the wave stands as the wave model has it, its foot is so many of its heights ahead of its crest)
const float MODEL_FOOT_AHEAD = 1.5;
// Before that the rear veil is the feather of fine spray that the air tears off the crest as the wave stands up, between
// these stages: low, thin, and blown far back.
const vec2 FEATHERS_FROM = vec2(-0.45, 0.1);
const vec2 FEATHER_RISES = vec2(0.10, 0.42);
const float FEATHER_LEANS = 1.1;
const float FEATHER_THICK = 0.62;
const float VEIL_LEANS = 0.55;
// The spray flies up in bursts this many metres across that come and go, so many a second.
const float BURSTS_ACROSS = 2.6;
const float BURSTS_CHANGE = 0.9;
// It thins out as the mass settles, between these stages of the wave's breaking, to this share.
const vec2 SETTLES_BETWEEN = vec2(1.7, 3.4);
const float SETTLED_THROWS = 0.4;
// Near the eye it is gone: a veil an arm's length away is a wall.
const vec2 VEIL_FADES = vec2(2.0, 7.0);

void main() {
  vec2 outwards = position.xz;
  float th = atan(outwards.y, outwards.x);
  float isAtFoot = step(3.5, position.y);
  float isRear = step(1.5, position.y) - isAtFoot;
  float upVeil = position.y - 2.0 * isRear - 4.0 * isAtFoot;
  float partWay = mix(mix(VEILS_STAND_AT.x, VEILS_STAND_AT.y, isRear), FOOT_STANDS_AT, isAtFoot);

  vec4 crestPlace = crestPlaceAt(outwards, th);
  vec2 heading = crestPlace.yz;
  vec2 crestPoint = outwards * crestPlace.x;
  vec4 breaking = breakingAt(crestPoint, uTime);
  float crestStage = breaking.x;
  float waveHeight = max(breaking.z, 0.1);
  float landed = landedAt(crestStage);
  float isHeld = smoothstep(HELD_TO_STAND.x, HELD_TO_STAND.y, crestPlace.w);
  float stoodUp = standsAsBreaker(crestStage) * breaking.y * isHeld;

  // The top of the white water: of the mass a landed lip has thrown up, or of the wave model's own crest.
  float alongCrest = th * crestPlace.x;
  vec2 onFront = frontPoint(partWay, crestStage, hollownessOf(breaking.w)).xy;
  onFront.y *= towerOfMass(alongCrest, partWay, landed);
  float crestLevel = waveF(crestPoint, uTime).x;
  vec2 stands = crestPoint + heading * onFront.x * waveHeight * stoodUp;
  float standsAt = crestLevel + (onFront.y - 1.0) * waveHeight * stoodUp;
  float hasLanded = smoothstep(LIP_LANDS.x, LIP_LANDS.y, crestStage);
  float ofWhiteWater = brokenAt(crestStage) * smoothstep(0.30, 0.55, waveHeight) * isHeld;
  float billowing = max(stoodUp * landed, ofWhiteWater);
  standsAt += billowing * billowsStandOut(th, -downWhiteFront(partWay, waveHeight)) * waveHeight;
  float landing = stoodUp * isAtFoot * hasLanded * (1.0 - smoothstep(LIP_LANDS.y, LIP_LANDS.z, crestStage));
  vec2 foot = crestPoint + heading * (mix(MODEL_FOOT_AHEAD, onFront.x, stoodUp) + FOOT_AHEAD) * waveHeight;
  stands = mix(stands, foot, isAtFoot);
  standsAt = mix(standsAt, waveF(foot, uTime).x, isAtFoot);
  float feather = stoodUp * isRear * smoothstep(FEATHERS_FROM.x, FEATHERS_FROM.y, crestStage) * (1.0 - hasLanded);
  stands = mix(stands, crestPoint, feather);
  standsAt = mix(standsAt, crestLevel, feather);

  // The veil on it.
  float burst = noise(vec2(alongCrest / BURSTS_ACROSS + 17.0 * isRear, uTime * BURSTS_CHANGE));
  float rises = mix(VEIL_RISES.x, VEIL_RISES.y, smoothstep(0.25, 0.8, burst));
  rises = mix(rises, mix(SPLASH_RISES.x, SPLASH_RISES.y, burst * burst), isAtFoot);
  rises = mix(rises, mix(BURST_RISES.x, BURST_RISES.y, burst), landing);
  rises = mix(rises, mix(FEATHER_RISES.x, FEATHER_RISES.y, burst), feather);
  float metresUp = upVeil * (VEIL_ROOTED + rises) * waveHeight;
  float leans = mix(mix(VEIL_LEANS, FEATHER_LEANS, feather), mix(SPLASH_LEANS, VEIL_LEANS, landing), isAtFoot);
  vec2 p = stands - heading * leans * upVeil * upVeil * waveHeight;
  float height = standsAt - VEIL_ROOTED * waveHeight + metresUp;

  // The hard limit, as the breaker's own mesh has it.
  vec3 rest = vec3(outwards.x * crestPlace.x, uSeaLevel, outwards.y * crestPlace.x);
  vec3 displacement = vec3(p.x, uSeaLevel + height, p.y) - rest;
  vec3 limited = clamp(displacement, vec3(-20.0, -4.0, -20.0), vec3(20.0, 11.0, 20.0));
  vec3 excess = abs(limited - displacement);
  float isWithinLimit = (excess.x + excess.y + excess.z < 1e-5) ? 1.0 : 0.0;
  vec3 placed = isWithinLimit > 0.5 ? rest + limited : rest;
  gl_Position = projectionMatrix * viewMatrix * vec4(placed, 1.0);

  vUpVeil = upVeil;
  float ofMass = max(stoodUp * hasLanded, ofWhiteWater);
  vThick = (mix(ofMass, max(SPLASH_THICK * ofMass, BURST_THICK * landing), isAtFoot) + FEATHER_THICK * feather)
    * mix(1.0, SETTLED_THROWS, smoothstep(SETTLES_BETWEEN.x, SETTLES_BETWEEN.y, crestStage))
    * smoothstep(VEIL_FADES.x, VEIL_FADES.y, distance(cameraPosition, placed)) * isWithinLimit;
  vOnVeil = vec2(th, metresUp);
}
