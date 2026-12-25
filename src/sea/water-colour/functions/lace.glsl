// The lace that all foam on the sea is drawn in: three readings of the detail texture, fine, small and broad, that only
// drift, and how much of such a pattern foam of some thickness covers.

// The broad net: so many of its tiles to a metre, and how a broader reading still bends it.
const float BROAD_LACE_A_METRE = 0.062;
const float LACE_BENDS_A_METRE = 0.027;
const float LACE_BENDS_BY = 0.22;
// On the sheet of water that runs up the sand foam is lace until it is LACE_UNTIL thick (0 to 1), and by then its threads
// have spread over LACE_OPENS_BY of the lace pattern's range (laceThresholdOnSand); thicker, it closes up into a sheet.
const float LACE_UNTIL = 0.72;
const float LACE_OPENS_BY = 0.5;

// The foam's finest reading, 1.3 m across, which only drifts: the foam's lace and bubbles, and from under water the surface's
// finest facets.
vec2 turnedForFine(vec2 place) {
  return vec2(-place.x + place.y, -place.x - place.y) * (0.71 * 0.77);
}
vec4 fineLaceAt(vec2 laceFrom, vec2 stepX, vec2 stepY) {
  return detailAt(turnedForFine(laceFrom) + uTime * vec2(-0.05, -0.06), turnedForFine(stepX), turnedForFine(stepY));
}
// And the one as fine as the small ripples.
vec2 turnedForSmall(vec2 place) {
  return vec2(place.x * 0.28 + place.y * 0.96, -place.x * 0.96 + place.y * 0.28);
}

vec4 smallLaceAt(vec2 laceFrom, vec2 stepX, vec2 stepY) {
  return detailAt(turnedForSmall(laceFrom) * 0.23 + uTime * vec2(0.031, 0.017), turnedForSmall(stepX) * 0.23, turnedForSmall(stepY) * 0.23);
}
// A broad lace, with holes a stride and more across, which shows from as far as foam is seen at all, bent by a broader
// reading still: straight, its meshes were all of a size, a giraffe's skin.
vec4 broadLaceAt(vec2 laceFrom, vec2 stepX, vec2 stepY, out vec4 bends) {
  bends = detailAt(turnedForSmall(laceFrom) * LACE_BENDS_A_METRE + 0.31,
    turnedForSmall(stepX) * LACE_BENDS_A_METRE, turnedForSmall(stepY) * LACE_BENDS_A_METRE);
  return detailAt(turnedForSmall(laceFrom).yx * BROAD_LACE_A_METRE + LACE_BENDS_BY * (bends.rg - 0.5) + uTime * vec2(0.004, 0.006),
    turnedForSmall(stepX).yx * BROAD_LACE_A_METRE, turnedForSmall(stepY).yx * BROAD_LACE_A_METRE);
}

// Where on a lace pattern (0..1) foam of this density (0..1) starts to show: above the top of the pattern (nowhere)
// with no foam, below its bottom (everywhere) with thick foam.
float laceThreshold(float density) {
  return mix(1.0, -0.12, density * density * (3.0 - 2.0 * density));
}

// The same for foam on the sheet of water that runs up the sand: there it is lace - a net of white threads with
// the sand showing in every mesh of it - until it is nearly as thick as it can be, and only then a sheet. (By
// laceThreshold, anything more than thin foam on the sand was a white sheet with a few pools in it.)
float laceThresholdOnSand(float density) {
  return 1.0 - LACE_OPENS_BY * smoothstep(0.0, LACE_UNTIL, density)
    - (1.12 - LACE_OPENS_BY) * smoothstep(LACE_UNTIL, 1.0, density);
}

// Foam of this density drawn over a lace pattern, where the pattern is above `threshold` (laceThreshold of the
// density): the more foam, the more of the pattern it covers, from lace where it is thin to a white sheet with
// holes where it is thick. Its edges are softer further from the eye.
float foamAsLace(float density, float threshold, float lacePattern, float cameraDistance) {
  float laceFullFrom = threshold + 0.14 + 0.5 * smoothstep(15.0, 90.0, cameraDistance);
  return smoothstep(threshold, laceFullFrom, lacePattern) * (0.62 + 0.38 * density);
}
