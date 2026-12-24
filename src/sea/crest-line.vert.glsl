// A debug line along the crest of the main swell's wave nearest the line its waves break on, to show that the crest
// picture finds it (crest-picture.ts). The breaker's own mesh keeps to the crest in the same way.
//
// The strip carries position and nothing else: (x, z) is the unit vector outwards from the atoll's centre, and y
// says which edge of the strip this is (-1 or 1).
// Needs the wave model's defines (see waves.glsl), and those of crest-place.glsl.
//
// Read docs/DEVICE_NOTES.md first: no function here has out or inout parameters, there are no loops, and nothing
// branches once the position is put together. The block at the end is the hard limit that keeps a bad vertex from
// being flung away.

uniform float uTime;    // seconds on the clock the waves run by
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)

varying float vShown;   // how much of the line shows here, 0 to 1

#include "waves"
#include "crest-place"

// The strip is twice this wide, and floats this far above the water so that it is not lost in it.
const float HALF_WIDTH = 0.3;
const float ABOVE_THE_WATER = 0.12;

void main() {
  vec2 outwards = position.xz;
  float th = atan(outwards.y, outwards.x);
  vec4 crest = crestPlaceAt(outwards, th, 0.0);

  // The strip lies across the crest, along the way the swell is travelling.
  vec2 p = outwards * crest.x + crest.yz * position.y * HALF_WIDTH;
  float height = waveF(p, uTime).x;

  // The hard limit: a vertex stays inside a box around its place. If the GPU returns anything outside
  // it (huge, infinite or not-a-number), the vertex is left there and not shown.
  vec3 rest = vec3(outwards.x * crest.x, uSeaLevel, outwards.y * crest.x);
  vec3 displacement = vec3(p.x, uSeaLevel + height + ABOVE_THE_WATER, p.y) - rest;
  vec3 limited = clamp(displacement, vec3(-5.0), vec3(5.0));
  vec3 excess = abs(limited - displacement);
  float isWithinLimit = (excess.x + excess.y + excess.z < 1e-5) ? 1.0 : 0.0;
  vShown = step(HELD_TO_BE_DRAWN, crest.w) * isWithinLimit;
  gl_Position = projectionMatrix * viewMatrix * vec4(isWithinLimit > 0.5 ? rest + limited : rest, 1.0);
}
