// The sky as water gives it back by night. The night's horizon is indigo, and a mirror as good as wet sand gave it back as it
// is: the water washing up the beach was a band of indigo along a grey-blue sea. So the sky in water leans to the sea's own
// blue, on the sand and at sea alike, or the band ends at a line. It leans only as far as the sky is indigo: night begins
// while the west is still orange, and that leant so was olive.

const vec3 NIGHT_SKY_IN_WATER = vec3(1.05, 1.28, 0.85);
// How far the sky's blue stands over its red, as a share of the blue, where the leaning begins and where it is whole.
const vec2 SKY_IS_INDIGO = vec2(0.10, 0.60);

// sky: its colour where the mirror looks. night: 0 by day to 1 at night.
vec3 skyInWater(vec3 sky, float night) {
  float indigo = smoothstep(SKY_IS_INDIGO.x, SKY_IS_INDIGO.y, (sky.b - sky.r) / max(sky.b, 1e-3));
  return sky * mix(vec3(1.0), NIGHT_SKY_IN_WATER, night * indigo);
}
