// The cloud of white water a breaking wave throws up: soft puffs that face the eye, over the breaker's own mesh
// (breaker.vert.glsl), which is the solid water under them. Water beaten to spray has no skin: seen by its mesh alone it
// was a folded cloth.
//
// Every puff is placed by the wave model at its own stretch of the crest, from the stage of the wave's breaking there and
// its height, and by nothing that is kept from frame to frame: so the cloud goes with any wave, of any size and from any
// side, and a stopped clock stops it. There are two kinds (`aPuff.z`, below and above BURSTS_FROM):
//   the roller's   lie on the front of the white water for as long as it runs, and tumble down it, one after another
//   the burst's    are thrown up where the lip lands, once, rise in an arc and sink back; and some of them, instead, come
//                  off the crest as it goes over, a mist that the wave runs out from under and leaves behind it
// (Until the lip lands there is no roller, and its puffs are the froth that hangs along the lip's edge.)
// The breaker's mesh lets its wave go to follow the next one, while its white water still runs in. So there are the
// roller's puffs twice, for the wave at the reef and for the one before it (from EARLIER_WAVES_FROM up): as the one
// becomes the other each puff of the first is where its twin of the second takes over.
//
// position: (x, z) is the unit vector outwards from the atoll's centre, y whether the wave breaks on the reef (0) or on
// the sand (1: crest-place.glsl). aPuff: (the corner's place on the puff, -1 to 1 across and up; the puff's number, evenly
// from 0 to 1 over its kind, the bursts' two more and an earlier wave's rollers' four (breaker-strip.ts); a number of its
// own, 0 to 1).
//
// This file finds the puff's wave. The rest is in surf-cloud/, a file for each part with its numbers at the head, in the
// order main has them.
//
// Needs what breaker.vert.glsl needs of the wave (waves, crest-place, breaker-state, breaker-front).
// Read docs/DEVICE_NOTES.md first: no function here has out or inout parameters, there are no loops, and nothing
// branches once the position is put together.
attribute vec4 aPuff;

uniform float uTime;
uniform float uSeaLevel;
uniform float uDebugMode;
uniform float uWind;    // the wind's strength, 0 (none) to 1 (high)
uniform sampler2D uBreakerShapes;
uniform sampler2D uBillows;
uniform vec3 uSunDirection;
uniform float uNight;

varying vec2 vOnPicture;    // where in the picture of puffs
varying vec4 vPuff;    // (how thick it is, 0 to 1; how far it has come apart, 0 to 1; how little the wave shades itself, 0
                       // to 1; how far it is drops alone, drawn out along the crest: the froth on a falling lip's edge and
                       // the mist off the crest, 0 to 1)
varying vec4 vLitFrom;    // the shares of its light that come from above, the right, the left and the eye's side
varying float vSunBehind;    // how far a low sun stands behind it, 0 to 1
varying float vHeightsUp;    // how far over the water at its foot, in the wave's heights

#include "waves"
#include "crest-place"
#include "breaker-state"
#include "billows"
#include "white-water-light"
#include "../shaders/shared/noise"
#include "breaker-front"
#include "crest-state"
#include "bore-size"

// A puff whose number is over the first of these is a burst's, and over the second a roller's of an earlier wave.
const float BURSTS_FROM = 1.5;
const float EARLIER_WAVES_FROM = 3.5;

// One of a puff's own numbers, 0 to 1, from the one it was given.
float ownNumber(float own, float which) {
  return fract(own * (7.13 + 11.31 * which) + 0.37 * which);
}

void main() {
  // Which kind of puff this is.
  vec2 outwards = position.xz;
  float th = atan(outwards.y, outwards.x);
  float onShore = position.y;
  float wavesAgo = step(EARLIER_WAVES_FROM, aPuff.z);
  float isBurst = step(BURSTS_FROM, aPuff.z) - wavesAgo;
  float number = aPuff.z - 2.0 * isBurst - 4.0 * wavesAgo;
  float own = aPuff.w;

  // The wave at its crest there.
  vec4 crestPlace = crestOfWave(outwards, th, wavesAgo, onShore);
  float held = (1.0 - wavesAgo) * crestPlaceAt(outwards, th, onShore).w;
  vec2 heading = crestPlace.yz;
  vec2 crestPoint = outwards * crestPlace.x;
  vec4 breaking = breakingOfCrest(outwards, th, wavesAgo, onShore);
  vec4 levels = levelsOfCrest(outwards, th, wavesAgo, onShore);
  float smaller = 1.0 / mix(1.0, SHORE_WAVE_SMALLER, onShore);
  float alongCrest = alongTheCrest(outwards, th, wavesAgo, onShore);
  float heaviness = heavinessHere(breaking.w, heading);
  float clear = fallsClear(heaviness);
  // (as the mesh has it, which breaks a little sooner here than there: by the whole wave's stage the burst was before the
  // lip)
  float crestStage = stageOfLip(stageOfCrest(breaking, levels), alongCrest, heaviness);
  float waveHeight = max(breaking.z, 0.1);
  float isHeld = smoothstep(HELD_TO_STAND.x, HELD_TO_STAND.y, held);
  float stoodUp = standsAsBreaker(crestStage) * breaking.y * isHeld;
  float landed = landedAt(crestStage, heaviness);
  float crestLevel = levels.x;

  #include "surf-cloud/rollers-puff"
  #include "surf-cloud/bursts-puff"
  #include "surf-cloud/placed"
  #include "surf-cloud/facing-the-eye"
  #include "surf-cloud/lit"
}
