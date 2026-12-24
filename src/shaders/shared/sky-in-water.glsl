// The sky as water gives it back by night. The night's horizon is indigo, and a mirror as good as wet sand gave it back as it
// is: the water washing up the beach was a band of indigo along a grey-blue sea. So the sky in water leans to the sea's own
// blue, on the sand and at sea alike, or the band ends at a line.

const vec3 NIGHT_SKY_IN_WATER = vec3(1.05, 1.28, 0.85);

// sky: its colour where the mirror looks. night: 0 by day to 1 at night.
vec3 skyInWater(vec3 sky, float night) {
  return sky * mix(vec3(1.0), NIGHT_SKY_IN_WATER, night);
}
