// The patterns that the reef's ground rises and falls by: its mounds and pools, its lumps, and the things that are made of
// them. Each is worked out from the place alone. (reef-height.glsl shapes the ground by them, reef-cover.glsl says what
// covers it.)
#include "shore"

// The gardens' pools and mounds: -1 in the deepest of a pool, +1 on the top of a mound. Two egg-box patterns across
// each other, bent out of line (or the mounds would lie in rows, each like the next), and a broader swell under
// them, so that here the mounds crowd together and there the pools run into one another.
float gardenMounds(float x, float z) {
  float bentX = x + 18.0 * sin(z * 0.023 + 1.1) + 7.0 * sin(z * 0.061 + x * 0.013);
  float bentZ = z + 18.0 * sin(x * 0.019 + 2.3) + 7.0 * sin(x * 0.057 - z * 0.017);
  return 0.5 * sin(bentX * 0.071 + 0.9) * sin(bentZ * 0.066 + 2.1)
    + 0.3 * sin(bentX * 0.153 + bentZ * 0.047) * sin(bentZ * 0.139 - bentX * 0.031 + 1.3)
    + 0.2 * sin(x * 0.027 + 0.5) * sin(z * 0.031 + 1.9);
}

// Where the gardens' basins would lie if the gardens had no end: a broad pattern of their own, bent out of line, so
// that some half dozen lie round the atoll. 1 on the floor of one, 0 outside.
float basinPattern(float x, float z) {
  float bentX = x + 22.0 * sin(z * 0.017 + 0.4);
  float bentZ = z + 22.0 * sin(x * 0.015 + 1.7);
  // (their rims wander with a finer pattern, or each would be a rounded square)
  float rim = 0.16 * sin(x * 0.083 + z * 0.041 + 1.2) * sin(z * 0.077 - x * 0.036 + 0.7);
  return smoothstep(0.35, 0.7, sin(bentX * 0.026 + 2.6) * sin(bentZ * 0.029 + 0.3) + rim);
}

// The gardens' basins: 1 on the floor of one, 0 outside. Only within the gardens (`along` is the distance along the
// reef), clear of the shallows a wader keeps to and of the crest the swell breaks on.
float gardenBasins(float x, float z, float along) {
  float begun = smoothstep(GARDENS_BEGIN + 6.0, GARDENS_BEGIN + 22.0, along);
  float ended = smoothstep(CREST_BEGINS - 30.0, CREST_BEGINS - 14.0, along);
  return begun > 0.0 && ended < 1.0 ? basinPattern(x, z) * begun * (1.0 - ended) : 0.0;
}

// The reef's small bumps, a hand high: 1 on the top of one, -1 in a dip.
float reefBumps(float x, float z) {
  return sin(x * 0.6 + z * 0.3) * sin(z * 0.7);
}

// The reef's lumps: 1 on the top of one, -1 between. Some 4 m across, in no rows. They are the fallen blocks of
// the notches, the coral heads of the terrace and the spurs, and the rounded masses of the walls.
float reefLumps(float x, float z) {
  return sin(x * 0.75 + 1.7 * sin(z * 0.33)) * sin(z * 0.7 + 1.7 * sin(x * 0.29));
}

// Fallen blocks, where the lumps are as given: 1 on the top of one, 0 on the floor between, over a quarter of it.
float fallenBlocks(float lumps) {
  return smoothstep(0.1, 0.7, lumps);
}

// The big coral heads of the terrace: 1 on one, 0 between. They stand in a few clusters. `gardenPattern` is
// gardenMounds there.
float terraceHeads(float lumps, float gardenPattern) {
  return smoothstep(0.45, 0.85, lumps) * smoothstep(0.2, 0.55, gardenPattern);
}

// The rounded masses that stand out of a wall: 1 in the middle of one, 0 between. `pattern` is a broad pattern
// of mounds there (-1 to 1): where it is high the masses are many and large, where it is low few and small.
float wallMasses(float lumps, float pattern) {
  return smoothstep(0.1, 0.8, lumps + 0.6 * pattern - 0.4);
}

// The lee side's own pattern of mounds: its sill's rises and falls, the patches of reef left standing on the sill,
// and the lumps of the wall outside it.
float leeMounds(float x, float z) {
  return gardenMounds(x + 137.0, z + 59.0);
}

// The patches of reef still standing on the lee side's sill: 1 on a patch, 0 between. `mounds` is leeMounds there.
float leePatches(float mounds) {
  return smoothstep(0.1, 0.4, mounds);
}

// The strip's heads (1 on one, 0 between) and its potholes (1 in one): each from the reef's lumps, read at a
// size of its own, so that neither lies in the other's rows.
float stripHeads(float x, float z) {
  // (crowded here and few there, by the gardens' broad pattern: evenly spaced, they were a string of beads
  // from the air)
  float crowding = 0.3 * gardenMounds(x * 1.4 + 50.0, z * 1.4 - 20.0);
  return smoothstep(0.05, 0.6, reefLumps(x * 0.62 + 3.0, z * 0.62 + 11.0) + crowding);
}

float stripPotholes(float x, float z) {
  return smoothstep(0.4, 0.6, reefLumps(x * 0.8 - 7.0, z * 0.8 + 2.0)) * (1.0 - stripHeads(x, z));
}
