// Where a place on white water reads the picture of its billows (billows-picture.ts): asked by the breaker's mesh,
// which stands out by them, and by the shader that lights them, so that both have the same puffs in the same places.
//
// direction: the way from the atoll's centre, an angle. alongSection: metres along the wave's cross-section, up its
// front and out over its back.
// Needs FULL_TURN (shaders/shared/turns) and uTime, declared by the includer.

// The picture goes this many times round the atoll (a whole number, so that it has no seam): once in some nine metres
// where the waves break, and as many metres along the cross-section.
const float BILLOWS_ROUND = 230.0 / FULL_TURN;
const float BILLOWS_SPAN = 8.7;
// (so far from the atoll's centre they are as long along the wave as across it)
const float BILLOWS_TRUE_AT = BILLOWS_SPAN * BILLOWS_ROUND;
// They roll down the wave's front as it goes, so many metres a second.
const float BILLOWS_ROLL = 1.5;
// On the shore, where the waves are so much smaller, the whole picture is so many times as small (a whole number: it has no
// seam round the atoll).
const float SHORE_LUMPS_FINER = 2.0;

// On a bore they are drawn out down its front, which falls: its metres ahead of the crest count for so much less there.
const float BORE_BILLOWS_DOWN_FRONT = 0.9;
float boreAlongSection(float behindCrest) {
  return min(behindCrest, 0.0) * BORE_BILLOWS_DOWN_FRONT + max(behindCrest, 0.0);
}

vec2 billowsPlace(float direction, float alongSection) {
  return vec2(direction * BILLOWS_ROUND, (alongSection + uTime * BILLOWS_ROLL) / BILLOWS_SPAN);
}
