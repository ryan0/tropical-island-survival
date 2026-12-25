// The pass: one gap through the reef, in the west-north-west, with a ridge of coral across it and a fan of sand outside.
#include "reef-patterns"
#include "reef-zones"

// Its direction, 3.55 radians, as its cosine and sine, so that finding it costs the shaders no trigonometry.
const float PASS_X = -0.9178;
const float PASS_Z = -0.3971;
// Inside the reef its mouth is a wide funnel in the gardens; it narrows to PASS_THROAT either side of its middle line at
// the crest. Its floor is flat, scoured by the current, and sinks from PASS_DEPTH_INSIDE to PASS_DEPTH_AT_CREST. The ridge
// lies PASS_RIDGE_AT along the reef, PASS_RIDGE_HEIGHT high.
const float PASS_THROAT = 22.0;
const float PASS_MOUTH_WIDER = 30.0;
const float PASS_DEPTH_INSIDE = 3.0;
const float PASS_DEPTH_AT_CREST = 9.0;
const float PASS_RIDGE_AT = 128.0;
const float PASS_RIDGE_HEIGHT = 1.8;
// Outside the crest the current drops its sand in a fan: it widens by PASS_LOBE_WIDER to either side, is highest along its
// middle, where it slopes gently to PASS_LOBE_DEPTH at PASS_LOBE_SLOPES_TO along the reef and then falls away to the sea
// floor by PASS_LOBE_ENDS, and it lies PASS_LOBE_SIDES_FALL lower at its edges.
const float PASS_LOBE_WIDER = 34.0;
const float PASS_LOBE_DEPTH = 12.5;
const float PASS_LOBE_SLOPES_TO = 212.0;
const float PASS_LOBE_ENDS = 262.0;
const float PASS_LOBE_SIDES_FALL = 8.0;

// How far to one side of the pass's middle line a spot lies (metres, one side negative), and whether it is on the
// pass's side of the atoll at all (1, or 0).
float besideThePass(float x, float z) {
  return z * PASS_X - x * PASS_Z;
}

float onThePassSide(float x, float z) {
  return step(0.0, x * PASS_X + z * PASS_Z);
}

// The pass through the reef: 1 along its bed, 0 beside it. `toOneSide` is besideThePass, `along` the distance
// along the reef. Its edges wander. (Only from the gardens out.)
float reefPass(float toOneSide, float along) {
  float halfWidth = PASS_THROAT + PASS_MOUTH_WIDER * (1.0 - smoothstep(60.0, 125.0, along))
    + 4.0 * sin(along * 0.09 + 0.6) + 2.5 * sin(along * 0.23 + toOneSide * 0.15);
  return (1.0 - smoothstep(0.55 * halfWidth, halfWidth, abs(toOneSide))) * smoothstep(55.0, 85.0, along);
}

// The ridge of coral across the pass: 1 along its top, 0 off it.
float passRidge(float along) {
  return 1.0 - smoothstep(3.0, 8.0, abs(along - PASS_RIDGE_AT));
}

// The fan of sand outside the pass. How far across it a spot lies: 0 on its middle line, 1 at its edge.
float acrossPassLobe(float toOneSide, float along) {
  float halfWidth = PASS_THROAT + PASS_LOBE_WIDER * smoothstep(FORE_REEF_BEGINS, PASS_LOBE_SLOPES_TO, along);
  return abs(toOneSide) / halfWidth;
}

// And how high its surface lies there: the ground rises to it wherever the reef is lower.
float passLobeHeight(float acrossLobe, float along) {
  float middle = -PASS_DEPTH_AT_CREST
    - (PASS_LOBE_DEPTH - PASS_DEPTH_AT_CREST) * smoothstep(FORE_REEF_BEGINS + 5.0, PASS_LOBE_SLOPES_TO, along)
    - (SEA_FLOOR_DEPTH - PASS_LOBE_DEPTH) * smoothstep(PASS_LOBE_SLOPES_TO, PASS_LOBE_ENDS, along);
  return middle - PASS_LOBE_SIDES_FALL * acrossLobe * acrossLobe;
}

// The pass's floor: flat, with its ridge of coral across.
float passFloor(float x, float z, float along) {
  return -mix(PASS_DEPTH_INSIDE, PASS_DEPTH_AT_CREST, smoothstep(70.0, 135.0, along))
    + PASS_RIDGE_HEIGHT * passRidge(along) * (0.6 + 0.4 * fallenBlocks(reefLumps(x, z)));
}

// The reef on the pass's side of the atoll: cut down to the pass's floor wherever it stands above it; outside, the
// ground rises to the pass's fan of sand wherever the reef is lower.
float reefByThePass(float reef, float x, float z, float along) {
  float besidePass = besideThePass(x, z);
  float inThePass = reefPass(besidePass, along);
  float cut = inThePass > 0.0 ? mix(reef, min(reef, passFloor(x, z, along)), inThePass) : reef;
  float passLobe = passLobeHeight(acrossPassLobe(besidePass, along), along);
  return mix(cut, max(cut, passLobe), smoothstep(FORE_REEF_BEGINS + 1.0, FORE_REEF_BEGINS + 15.0, along));
}

float cutByThePass(float reef, float x, float z, float along) {
  return onThePassSide(x, z) > 0.0 ? reefByThePass(reef, x, z, along) : reef;
}
