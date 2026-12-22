// One puff of the cloud a breaking wave throws up (surf-cloud.vert.glsl), from the picture of puffs that were worked out as
// things with depth (surf-puffs.ts). It is thinner the older it is, as spray that spreads is: its edges go first, and its
// middle last.
// Needs uDaylight and uNight (the light of the hour), uUnderWater and uSurfPuffs.
uniform float uDaylight;
uniform float uNight;
uniform float uUnderWater;    // 1 while the eye is under water
uniform sampler2D uSurfPuffs;
varying vec2 vOnPicture;
varying vec3 vPuff;
varying vec4 vLitFrom;
varying float vHeightsUp;

#include "foam-in-this-light"
#include "white-water-light"

// How dense a puff is when it is thrown and when it is gone, against the picture's own.
const vec2 PUFF_DENSITY = vec2(1.9, 0.35);
// How far above the water a puff comes in, in the wave's heights, or the sea would cut it along a line.
const float CLEAR_OF_WATER = 0.16;
// How much less light comes back to the eye from the middle of a puff than from its edge.
const float MIDDLE_DARKER = 0.30;

void main() {
  vec4 puff = texture2D(uSurfPuffs, vOnPicture);
  float density = mix(PUFF_DENSITY.x, PUFF_DENSITY.y, vPuff.y) * vPuff.x;
  float covers = 1.0 - pow(max(1.0 - puff.r, 0.002), density);
  float alpha = covers * smoothstep(0.0, CLEAR_OF_WATER, vHeightsUp) * (1.0 - uUnderWater);
  // (0.004 is about one step of 8-bit colour: nothing that could be seen is dropped)
  if (alpha < 0.004) discard;
  float lit = dot(vec4(puff.gba, 1.0 - MIDDLE_DARKER * puff.r), vLitFrom);
  gl_FragColor = vec4(foamInThisLight(uDaylight, uNight) * whiteWaterLight(lit, max(vHeightsUp, 0.0) + vPuff.z), alpha);
}
