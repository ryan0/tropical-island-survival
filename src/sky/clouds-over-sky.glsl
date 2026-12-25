// The clouds of the sky's pictures laid over the sky's own colour: written once for all that show them, the sky dome
// (sky.frag.glsl), the water that mirrors them and the window of sky that an eye under water has (sea/water.frag.glsl).
//
// Needs uDaylight and uCloudInShade.

// How bright a cloud's sunlit part is with the sun at the horizon and in full day (its red was divided to fit in the
// picture: BRIGHTEST_SUNLIT in cloud-bake.frag.glsl), and its shaded part.
const vec2 SUNLIT_CLOUD_BRIGHT = vec2(2.4, 1.85);
const float SHADED_CLOUD_BRIGHT = 0.82;

// clouds: what the pictures hold here (sky-picture.glsl). inSun: the colour of cloud in the sun here.
vec3 cloudsOverSky(vec3 sky, vec4 clouds, vec3 inSun) {
  // (the sky shows where the clouds do not hide it, and through cloud lost in haze, which takes its colour)
  float skyShows = 1.0 - clouds.a + clouds.b;
  vec3 sunlitCloud = inSun * clouds.r * mix(SUNLIT_CLOUD_BRIGHT.x, SUNLIT_CLOUD_BRIGHT.y, uDaylight);
  vec3 shadedCloud = uCloudInShade * clouds.g * SHADED_CLOUD_BRIGHT;
  return sky * skyShows + sunlitCloud + shadedCloud;
}
