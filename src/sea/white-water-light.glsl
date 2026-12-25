// The light on white water that stands: on the solid water of a breaking wave (water-colour/foam-shaded.glsl) and on the cloud it
// throws up (surf-cloud.frag.glsl). One rule for both, so that the cloud and what is under it are one thing.
//
// Spray is lit as a cloud is: light goes a long way into it before it comes out. So it is bright along its top and where
// it faces the sun, and blue-grey low down, where it turns away, and in the hollows between its clumps: nowhere hard.
// (Measured in sunlit white water a wave has just thrown up, the darkest tenth of it is a quarter darker than the
// lightest, and its light varies most from clump to clump, a quarter to an eighth of the wave's height across. Shaded
// less than that, it was even wool: docs/LOOK.md, "White water, measured".)
// litBySun: how much of the sun's light gets to it, 0 to 1. heightsUp: how far above the foot of the wave, in the wave's heights: the cloud's
// top stands WHITE_WATER_TOP of them up.
const vec3 WHITE_WATER_BELOW = vec3(0.48, 0.61, 0.74);
const vec3 WHITE_WATER_ABOVE = vec3(1.0, 1.0, 1.0);

const float WHITE_WATER_TOP = 1.25;
// With a low sun behind it the side that faces the eye is in shade, and gets so much of that light. (It got all of it, and at
// dusk the surf glowed before the sun, brighter than the sky.) The sun stands behind it as the eye looks towards the sun
// between these, by the cosine of the angle between the two along the level; and is low between these, by its height's sine.
const float LIT_FROM_BEHIND = 0.30;
// (That is the usual light, at the first of these. What is lighter or darker than it stays so by the second: all of it less by
// as much, the white was one flat grey.)
const vec2 GRAIN_FROM_BEHIND = vec2(0.75, 1.1);
// (And its hollows are darker than any white in the sun, and greyer, for that sky is no noon's blue: this is their colour, and
// light runs so much further down to reach it. By the blue of the sunlit white's hollows alone, it was a sheet of blue paint.
// All of it has so much of the light sky round the sun.)
const vec3 WHITE_WATER_BELOW_FROM_BEHIND = vec3(0.34, 0.43, 0.52);
const float HOLLOWS_FROM_BEHIND = 0.40;
const float SKY_FROM_BEHIND = 0.20;
const vec2 SUN_STANDS_BEHIND = vec2(0.0, 0.95);
const vec2 SUN_IS_HIGH = vec2(0.10, 0.48);

// How far a low sun stands behind white water, 0 to 1. fromEye: the way from the eye to it, along the level.
float sunIsBehind(vec2 fromEye, vec3 sun, float night) {
  float towardsSun = dot(fromEye, sun.xz) / max(length(fromEye) * length(sun.xz), 1e-4);
  return smoothstep(SUN_STANDS_BEHIND.x, SUN_STANDS_BEHIND.y, towardsSun)
    * (1.0 - smoothstep(SUN_IS_HIGH.x, SUN_IS_HIGH.y, sun.y)) * (1.0 - night);
}

vec3 whiteWaterLight(float litBySun, float heightsUp, float sunBehind) {
  float inShade = LIT_FROM_BEHIND * GRAIN_FROM_BEHIND.x + GRAIN_FROM_BEHIND.y * (litBySun - GRAIN_FROM_BEHIND.x);
  float lit = mix(litBySun, inShade, sunBehind);
  float upIt = clamp(heightsUp / WHITE_WATER_TOP, 0.0, 1.0) * (1.0 - 0.5 * sunBehind);
  float light = 1.15 * lit + 0.30 * upIt - 0.24 + SKY_FROM_BEHIND * sunBehind;
  float furtherDown = HOLLOWS_FROM_BEHIND * sunBehind;
  vec3 below = mix(WHITE_WATER_BELOW, WHITE_WATER_BELOW_FROM_BEHIND, sunBehind);
  return mix(below, WHITE_WATER_ABOVE, clamp((light + furtherDown) / (1.0 + furtherDown), 0.0, 1.0));
}
