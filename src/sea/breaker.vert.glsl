// The breaker's own mesh: a strip that keeps to the crest of the groundswell's wave as it comes in over the reef,
// breaks and runs on as white water. Along that strip it is the sea: the sea's mesh leaves it out (crest-place.glsl).
// Its rows lie close where the wave is steep, and go with the crest, where the sea's lie still and let it pass.
//
// Everywhere it is the wave model's own surface (waveF), so that at its two edges it and the sea are one. Where a wave
// throws a lip, the rows on its front move from that surface to the front's cross-section (breaker-shapes.ts): the
// face stands up hollow, and the rows that lay crowded under the crest are thrown out ahead of it as the lip, with two
// sides and a thickness; it falls, lands and is thrown up again as a mass of white water; and the rows go back to the
// model's own low front of white water as that takes over.
//
// There are two such strips, for its waves break twice: on the reef, and what is left of them on the sand, a third as
// high (crest-place.glsl). All that is said here of a wave goes for both.
//
// The mesh carries position and nothing else: (x, z) is the unit vector outwards from the atoll's centre, and y is how
// far along the strip's cross-section this row lies, from its edge ahead of the wave (0) to its edge behind (1); and 2
// more on the shore.
//
// Needs the wave model's defines (see waves.glsl) and the MAIN_SWELL ones (crest-place.glsl, breaker-state.glsl), those
// of breaker-front.glsl, and the shares of the path that breaker-shapes-config.ts gives out, SHAPE_FACE_ENDS,
// SHAPE_UNDERSIDE_ENDS and SHAPE_TIP_ENDS (sea-defines.ts).
//
// What is worked out for a row is in breaker-mesh/, a file for each part with its numbers at the head, in the order main has
// them.
//
// Read docs/DEVICE_NOTES.md first: no function here has out or inout parameters, there are no loops, and nothing
// branches once the position is put together. The hard limit keeps a bad vertex from being flung away.

uniform float uTime;    // seconds on the clock the waves run by
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uWind;    // the wind's strength, 0 (none) to 1 (high)
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)
uniform sampler2D uBreakerShapes;    // the front's cross-sections (breaker-shapes-picture.ts)
uniform sampler2D uBillows;    // the billows of white water (billows-picture.ts)

// (`centroid`: water.frag.glsl says why.)
centroid varying vec3 vWaterPosition;      // this point's position in the world
centroid varying vec3 vWaterNormal;      // the surface's normal
centroid varying vec4 vWaveState;   // (foam being made 0..1, metres off the beach, how high the swells lift the water, and
                      // how high the wind's chop does, in its own typical heights)
centroid varying vec2 vWaterAtRest;    // where this water lies on the still sea (x, z): the foam it carries is read there
centroid varying float vWaterCarried;  // how far the wave has carried this water along with it, in metres
centroid varying float vWaterBehind;   // metres of water behind the surface, level with it (see water.frag.glsl)
centroid varying float vStrip;   // how well a crest is held here, and of which wave (held-crest.glsl)
centroid varying vec3 vWhiteMass;      // the piled white water: (how far this is it, metres along the cross-section, how high
                              // up its front, 0 at its foot to 1 at its top)
centroid varying vec4 vWaveAhead;    // the big wave coming in on this water: (metres from here to its crest; its height in
                       // metres; how far it has turned white, 0..1; how much this water has to do with it, 0..1)
// A broken wave of each swell: (how white it is here, 0..1; metres behind its crest; its height in metres; metres along the
// reef to where its crest is).
centroid varying vec4 vMainBore;
centroid varying vec4 vOtherBore;
centroid varying vec4 vLip;    // the lip while it falls: (how far out along it, 0 at the crest to 1 at its tip; metres from
                      // its tip; how far this is it, 0 to 1, or below 0 how far this is the face in its shade; how far its
                      // edge is torn, 0 to 1)

#include "waves"
#include "crest-place"
#include "breaker-state"
#include "billows"
#include "../shaders/shared/noise"
#include "breaker-front"
#include "crest-state"

// Slopes of the sea are measured over this many metres.
const float SLOPE_STEP = 0.15;
// On the wave model's own surface, the rows that will be the front's lip begin so many of the wave's heights ahead of its
// crest.
const float LIP_ROWS_AHEAD = 0.35;

// How far ahead of the crest a row lies on the wave model's own surface, in metres: below 0 behind it.
float liesAhead(float partWay, float waveHeight, float foot, float onShore) {
  float lipRows = LIP_ROWS_AHEAD * waveHeight;
  float lipFrom = mix(FRONT_LIES.x, FRONT_LIES.y, SHAPE_FACE_ENDS);
  float onRun = clamp(partWay / FRONT_LIES.x, 0.0, 1.0);
  float onFace = clamp((partWay - FRONT_LIES.x) / (lipFrom - FRONT_LIES.x), 0.0, 1.0);
  float onLip = clamp((partWay - lipFrom) / (FRONT_LIES.y - lipFrom), 0.0, 1.0);
  float onBack = clamp((partWay - FRONT_LIES.y) / (1.0 - FRONT_LIES.y), 0.0, 1.0);
  // (the back's rows lie closer the nearer the crest)
  float stripAhead = ofBreak(STRIPS_AHEAD, onShore);
  return stripAhead - (stripAhead - foot) * onRun - (foot - lipRows) * onFace - lipRows * onLip
    - ofBreak(STRIPS_BEHIND, onShore) * onBack * (0.35 + 0.65 * onBack);
}

void main() {
  vec2 outwards = position.xz;
  float onShore = step(1.5, position.y);
  float partWay = position.y - 2.0 * onShore;
  float th = atan(outwards.y, outwards.x);

  // The crest, and how the wave breaks there.
  vec4 crestPlace = crestPlaceAt(outwards, th, onShore);
  vec2 heading = crestPlace.yz;
  vec2 crestPoint = outwards * crestPlace.x;
  vec4 breaking = breakingOfCrest(outwards, th, 0.0, onShore);
  vec4 levels = levelsOfCrest(outwards, th, 0.0, onShore);
  float alongCrest = alongTheCrest(outwards, th, 0.0, onShore);
  float heaviness = heavinessHere(breaking.w, heading);
  float crestStage = stageOfLip(stageOfCrest(breaking, levels), alongCrest, heaviness);
  float waveHeight = max(breaking.z, 0.1);
  // (whether it throws a lip, and whether that falls clear or goes down the face as a roller)
  float throws = throwsLip(heaviness);
  float clear = fallsClear(heaviness);

  // How far the wave stands as a breaker, and its lip has burst into white water.
  float isHeld = smoothstep(HELD_TO_STAND.x, HELD_TO_STAND.y, crestPlace.w);
  float stoodUp = standsAsBreaker(crestStage) * breaking.y * isHeld;
  float landed = landedAt(crestStage, heaviness);

  #include "breaker-mesh/on-the-sea"
  #include "breaker-mesh/on-the-front"
  #include "breaker-mesh/billowing"

  // The hard limit: a vertex stays inside a box around its place at rest. If the GPU returns anything outside it
  // (huge, infinite or not-a-number), the vertex is left there and not shown.
  vec3 rest = vec3(outwards.x * crestPlace.x, uSeaLevel, outwards.y * crestPlace.x);
  vec3 displacement = vec3(p.x, uSeaLevel + height, p.y) - rest;
  vec3 limited = clamp(displacement, vec3(-20.0, -4.0, -20.0), vec3(20.0, 11.0, 20.0));
  vec3 excess = abs(limited - displacement);
  float isWithinLimit = (excess.x + excess.y + excess.z < 1e-5) ? 1.0 : 0.0;
  vec3 placed = isWithinLimit > 0.5 ? rest + limited : rest;
  gl_Position = projectionMatrix * viewMatrix * vec4(placed, 1.0);
  vWaterPosition = placed;
  vWaterAtRest = atRest;
  vWaterCarried = onFront.z * waveHeight * ofFront;
  float held = crestPlace.w * isWithinLimit;
  vStrip = markedByWave(held, outwards, th, onShore);
  vWaveAhead = vec4(ahead, waveHeight, mainTurnedWhite(sea.y), toldOfWave(held, waveHeight, atRest));

  // The lip: from its foot on the face out to its tip and back to the crest; and how far it has fallen.
  float lipFrom = mix(FRONT_LIES.x, FRONT_LIES.y, SHAPE_FACE_ENDS);
  float onLip = step(lipFrom, partWay) * step(partWay, FRONT_LIES.y);
  float outAlongLip = 1.0 - clamp(abs(partWay - LIP_TIP) / (0.5 * (FRONT_LIES.y - lipFrom)), 0.0, 1.0);
  float lipFall = clamp(crestStage, 0.0, 1.0);

  #include "breaker-mesh/facing"
  #include "breaker-mesh/whitens"
  #include "breaker-mesh/white-water"
  #include "breaker-mesh/lip"
}
