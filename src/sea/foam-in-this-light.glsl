// The colour of foam, and of the spray thrown off it, in the light of the hour: white by day, warmer with the sun
// low, and by night the moon's cold light, dimmed. One rule for both, so that spray is never another colour than
// the white water it flies from. (The spray kept a rule of its own once, warm whenever the sun was down: by
// night it was tan against a blue sea, as the foam had been before it.)
// daylight: 0 with the sun at the horizon to 1 by day. night: 0 by day to 1 at night.
// (By day a little under the whitest, as it is in the photographs, whose white water is nowhere burnt out: at the whitest
// its billows were lost.)
const vec3 DAY_FOAM = vec3(0.935, 0.95, 0.96);
const vec3 LOW_SUN_FOAM = vec3(1.0, 0.86, 0.74);
const vec3 MOONLIT_FOAM = vec3(0.66, 0.78, 1.0);
const float NIGHT_LEAVES_FOAM = 0.38;
// With the sun on the horizon it has this much of its light, and most of it back soon after sunrise. (It had all of it, until
// the night took some: before sunrise and after sunset the surf glowed, brighter than the sky, three times as light as the sand.)
const float LOW_SUN_LEAVES_FOAM = 0.60;

vec3 foamInThisLight(float daylight, float night) {
  float light = mix(mix(LOW_SUN_LEAVES_FOAM, 1.0, sqrt(max(daylight, 0.0))), NIGHT_LEAVES_FOAM, night);
  return mix(mix(LOW_SUN_FOAM, DAY_FOAM, daylight), MOONLIT_FOAM, night) * light;
}
