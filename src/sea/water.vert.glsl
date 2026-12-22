// The water's vertex shader: it moves the wave mesh (uIsFlatSheet 0) by the wave model and passes the far sea (uIsFlatSheet 1)
// through untouched. The colouring is water.frag.glsl's, as for all water.
//
// Needs the wave model's defines (see waves.glsl), which water-materials.ts writes.
//
// Read docs/DEVICE_NOTES.md first: the wave mesh carries position and nothing else, no function here has out or
// inout parameters, and nothing branches once the position is put together. The block at the end is the hard limit
// that keeps a bad vertex from being flung away.

uniform float uTime;    // seconds on the clock the waves run by
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uIsFlatSheet;     // 1 for the far sea, which stays flat; 0 for the wave mesh
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)

varying vec3 vWaterPosition;      // this point's position in the world
varying vec3 vWaterNormal;      // the surface's normal
varying vec3 vWaveState;   // the wave model here: (foam being made 0..1, metres off the beach, height above still water)
varying float vWaterBehind;   // metres of water behind the surface, level with it (see water.frag.glsl)
#ifdef WATER_STANDS_STEEP
varying vec2 vWaterAtRest;    // where this water lies on the still sea (x, z): the foam it carries is read there
varying float vStrip;   // how far inside the strip that the breaker's own mesh draws, in metres (water.frag.glsl)
#endif

#include "waves"
#ifdef WATER_STANDS_STEEP
#include "crest-place"
uniform float uBreakerShown;    // 1 while the breaker's own mesh is drawn
#endif

// The surface's slope is measured between points this many metres apart.
const float SLOPE_STEP = 0.10;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWaterNormal = vec3(0.0, 1.0, 0.0);
  // (the far sea counts as open water, far off the beach)
  vWaveState = vec3(0.0, 200.0, 0.0);
  // (the flat sea has no far side to be seen through)
  vWaterBehind = 100.0;
  #ifdef WATER_STANDS_STEEP
  vWaterAtRest = wp.xz;
  vec2 outwards = normalize(wp.xz);
  vec4 crestPlace = crestPlaceAt(outwards, atan(wp.z, wp.x));
  float behindCrest = length(wp.xz) - crestPlace.x;
  // (Left out only where the breaker's mesh is sure to be: that one goes on until there is hardly a crest to follow,
  // and the two lie on each other there. Where this one was left out as soon, a sliver of neither showed.)
  vStrip = min(behindCrest + STRIP_AHEAD, STRIP_BEHIND - behindCrest) * step(0.95, crestPlace.w) * uBreakerShown;
  #endif
  if (uIsFlatSheet < 0.5) {
    vec2 p = wp.xz;
    vec3 wave = waveF(p, uTime);
    float alongX = waveF(p + vec2(SLOPE_STEP, 0.0), uTime).x;
    float alongZ = waveF(p + vec2(0.0, SLOPE_STEP), uTime).x;

    // The hard limit: the water stays within a few metres of its still level. If the GPU returns anything outside
    // that (huge, infinite or not-a-number), the vertex is simply left at rest, so no triangle can ever be stretched
    // across the scene.
    float limited = clamp(wave.x, -2.5, 5.0);
    float isWithinLimit = (abs(limited - wave.x) < 1e-5) ? 1.0 : 0.0;
    wp.y = isWithinLimit > 0.5 ? uSeaLevel + limited : uSeaLevel;
    vWaterNormal = isWithinLimit > 0.5
      ? normalize(vec3(wave.x - alongX, SLOPE_STEP, wave.x - alongZ)) : vec3(0.0, 1.0, 0.0);
    vWaterBehind = isWithinLimit > 0.5 ? waterBehindWave(wave.x) : 100.0;
    // (a vertex left at rest is drawn as plain water, out past the surf)
    vWaveState = isWithinLimit > 0.5 ? vec3(wave.y, wave.z, wave.x) : vec3(0.0, 60.0, 0.0);
  }
  vWaterPosition = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
