// Storm notches: bays that storms have broken out of the reef's edge on the swell's side, floored with fallen blocks, and
// the rubble that fell from each, spread on the terrace below its mouth.
#include "reef-zones"

// Each has the direction it lies in, half its width at its mouth, and how far along the reef it reaches in from the
// crest's edge. The direction is written as its cosine and sine (X and Z), so that finding a notch costs the shaders no
// trigonometry: the wide one lies at 2.05 radians (south-south-west), the east one at 0.95 (south-east), the small one at
// 2.6 (south-west).
const float WIDE_NOTCH_X = -0.4611;
const float WIDE_NOTCH_Z = 0.8874;
const float WIDE_NOTCH_HALF_WIDTH = 22.0;
const float WIDE_NOTCH_REACH = 18.0;
const float EAST_NOTCH_X = 0.5817;
const float EAST_NOTCH_Z = 0.8134;
const float EAST_NOTCH_HALF_WIDTH = 12.0;
const float EAST_NOTCH_REACH = 13.0;
const float SMALL_NOTCH_X = -0.8569;
const float SMALL_NOTCH_Z = 0.5155;
const float SMALL_NOTCH_HALF_WIDTH = 8.0;
const float SMALL_NOTCH_REACH = 10.0;

// One storm notch and the line of rubble below it: 1 in it, 0 to either side. In plan the notch is half an oval,
// widest at its mouth on the crest's edge and round at its head; below the mouth the line widens, as the rubble
// that fell from the notch spread. (towardsX, towardsZ) is the unit vector from the atoll's centre towards it;
// `sideWander` and `widthWander` make its sides wander.
float notchAt(
  float x, float z, float along, float towardsX, float towardsZ, float halfWidth, float reach, float sideWander,
  float widthWander
) {
  float toOneSide = z * towardsX - x * towardsZ + sideWander;
  float inFromMouth = clamp((FORE_REEF_BEGINS + 4.0 - along) / reach, 0.0, 1.0);
  float spread = 1.0 + 0.5 * smoothstep(FORE_REEF_BEGINS + 4.0, SPURS_END + 10.0, along);
  float widthHere = halfWidth * sqrt(max(1.0 - inFromMouth * inFromMouth, 0.0)) * widthWander * spread;
  // (only on its own side of the atoll)
  return (1.0 - smoothstep(widthHere - 4.0, widthHere, abs(toOneSide))) * step(0.0, x * towardsX + z * towardsZ);
}

// The storm notches and the lines of rubble below them: 1 in any of them, 0 outside. `lumps` is reefLumps there:
// it scallops their sides.
float stormNotches(float x, float z, float along, float lumps) {
  float sideWander = 3.0 * sin(along * 0.29) + 1.2 * lumps;
  float widthWander = 1.0 + 0.2 * sin(along * 0.17);
  float wide = notchAt(x, z, along, WIDE_NOTCH_X, WIDE_NOTCH_Z, WIDE_NOTCH_HALF_WIDTH, WIDE_NOTCH_REACH,
    sideWander, widthWander);
  float east = notchAt(x, z, along, EAST_NOTCH_X, EAST_NOTCH_Z, EAST_NOTCH_HALF_WIDTH, EAST_NOTCH_REACH,
    sideWander, widthWander);
  float small = notchAt(x, z, along, SMALL_NOTCH_X, SMALL_NOTCH_Z, SMALL_NOTCH_HALF_WIDTH, SMALL_NOTCH_REACH,
    sideWander, widthWander);
  return max(wide, max(east, small));
}

// Of a notch's line, the part where the reef is cut away (down to the spurs' ends), and the part below where its
// rubble lies on the terrace.
float notchCutAt(float along, float spursEnd) {
  return 1.0 - smoothstep(spursEnd - 12.0, spursEnd + 4.0, along);
}

float notchRubbleAt(float along, float spursEnd) {
  return smoothstep(spursEnd - 14.0, spursEnd + 2.0, along) * (1.0 - smoothstep(spursEnd + 12.0, spursEnd + 30.0, along));
}
