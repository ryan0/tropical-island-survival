// The light on white water that stands: on the solid water of a breaking wave (water.frag.glsl) and on the cloud it
// throws up (surf-cloud.frag.glsl). One rule for both, so that the cloud and what is under it are one thing.
//
// Spray is lit as a cloud is: light goes a long way into it before it comes out. So it is bright along its top and where
// it faces the sun, and blue-grey low down, where it turns away, and in the hollows between its clumps: nowhere hard.
// (Measured in sunlit white water a wave has just thrown up, the darkest tenth of it is a quarter darker than the
// lightest, and its light varies most from clump to clump, a quarter to an eighth of the wave's height across. Shaded
// less than that, it was even wool: docs/LOOK.md, "White water, measured".)
// lit: how much of the sun's light gets to it, 0 to 1. heightsUp: how far above the foot of the wave, in the wave's heights: the cloud's
// top stands WHITE_WATER_TOP of them up.
const vec3 WHITE_WATER_BELOW = vec3(0.48, 0.61, 0.74);
const vec3 WHITE_WATER_ABOVE = vec3(1.0, 1.0, 1.0);

const float WHITE_WATER_TOP = 1.25;

vec3 whiteWaterLight(float lit, float heightsUp) {
  float upIt = clamp(heightsUp / WHITE_WATER_TOP, 0.0, 1.0);
  return mix(WHITE_WATER_BELOW, WHITE_WATER_ABOVE, clamp(1.15 * lit + 0.30 * upIt - 0.24, 0.0, 1.0));
}
