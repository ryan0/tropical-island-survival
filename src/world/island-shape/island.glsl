// The shape of the land. THE FILES OF THIS FOLDER ARE THE ONLY DEFINITION OF IT.
// Shaders include them, and the build turns them into JavaScript functions of the same names
// (tools/glsl-for-program-plugin.ts), so that the program and the shaders can never disagree about where the ground is.
//
// Keep to the subset the converter understands: float functions of float arguments, float locals, `const float`
// numbers, + - * / and sin cos exp sqrt abs min max pow log2 floor atan(y, x) clamp mix step smoothstep mod. Names must be
// legal in JavaScript and in every GLSL version ("flat", "sample", "input", "output" and "smooth" are reserved words), and
// no two files may have a name in common.
//
// The atoll, from the outside in:   deep sea | drop-off | fore reef | reef crest | gardens | shallows | ocean beach |
// land | lagoon beach | lagoon
// It is a crescent of land around the lagoon; the opening (north) is mostly closed by a sandbar with one channel.
//
// This file is the whole ground's height (hgt), the land and the lagoon; the others are the ocean's beach (shore.glsl), its
// reef (reef-height.glsl, which includes what that is made of) and what covers the reef (reef-cover.glsl).
#include "shore"
#include "reef-height"

// The band of land is LAND_WIDTH_NORTH wide facing north, and LAND_WIDTH_ADDED_SOUTH wider facing south (home).
const float LAND_WIDTH_NORTH = 26.0;
const float LAND_WIDTH_ADDED_SOUTH = 44.0;
// The low plateau that the land rises to (atolls are flat).
const float PLATEAU_HEIGHT = 2.9;
// The lagoon. Its beach shelves down as steeply as a floor LAGOON_BEACH_FALLS_TO deep would make it, then levels
// off into a shelf of sand LAGOON_SHELF_DEPTH down, to wade and swim over, about LAGOON_SHELF_WIDTH wide. Beyond the
// shelf lies the basin, LAGOON_DEPTH down, with patch reefs standing up to PATCH_REEF_HEIGHT above it. In it there
// is one deep hole, HOLE_DEPTH down and HOLE_RADIUS across from its middle. (A lagoon this small is shallow; the
// hole is a rare thing, chosen for the diving.)
const float LAGOON_BEACH_FALLS_TO = 6.5;
const float LAGOON_SHELF_DEPTH = 1.6;
const float LAGOON_SHELF_WIDTH = 22.0;
const float LAGOON_DEPTH = 3.8;
const float PATCH_REEF_HEIGHT = 3.0;
const float HOLE_DEPTH = 13.0;
const float HOLE_RADIUS = 20.0;
// How far out from the lagoon's shore the way in from the inlet begins to broaden, and is as broad as it gets (m).
const float WAY_IN_BROADENS_FROM = 28.0;
const float WAY_IN_BROAD_BY = 55.0;
// The sandbank in the lagoon rises SANDBANK_HEIGHT above still water and is SANDBANK_RADIUS across at the waterline, from its
// middle.
const float SANDBANK_HEIGHT = 2.2;
const float SANDBANK_RADIUS = 20.0;
const float SANDBANK_RADIUS_SQUARED = SANDBANK_RADIUS * SANDBANK_RADIUS;
// So far inland from the ocean's shoreline the reef under the land begins to fall away (m).
const float REEF_FALLS_FROM = 5.0;
// So far off the ocean's beach its slope (shore.glsl), run on, has sunk below the sea floor (m).
const float BEACH_SLOPE_ENDS = 95.0;

// The width of the band of land (or, across the pass, of sandbar) in a direction, measured in from the ocean
// shoreline. A crescent: thickest in the south ("home"), tapering along both horns and across the pass, where the
// same band is only a low sandbar (shore.glsl decides how high it stands). Never below 21 m: the wave mesh reaches
// 9 m up the ocean beach and must find the same ground under it that the wave model expects.
float landW(float direction) {
  float southness = 0.5 + 0.5 * sin(direction);
  float crescent = LAND_WIDTH_NORTH + LAND_WIDTH_ADDED_SOUTH * pow(southness, 1.6);
  return crescent + 4.0 * sin(5.0 * direction + 1.0);
}

// A smooth minimum: like min(a, b), but it rounds off the corner where the two meet, over about `width`.
float smin(float a, float b, float width) {
  float h = max(width - abs(a - b), 0.0) / width;
  return min(a, b) - h * h * width * 0.25;
}

// The middle of the deep hole in the lagoon, north-east of the sandbank.
float holeX() {
  return 40.0;
}

float holeZ() {
  return -36.0;
}

// The middle of the sandbank in the lagoon (functions rather than constants, so that the program has them too).
float sandbankX() {
  return 4.0;
}

float sandbankZ() {
  return -8.0;
}

// The height of the lagoon's floor, and of its beach as it rises on the land side. `fromLagoonShore` is the metres on
// the land side of the lagoon's shoreline (negative in the lagoon); `inlet` is how much of the inlet lies there.
float lagoonHeight(
  float x, float z, float direction, float distanceFromCentre, float fromLagoonShore, float inlet
) {
  // `fromShore` is how far out from its shore this is. The beach shelves down and levels off into the shelf,
  // whose edge wanders; beyond it the floor drops to the basin, which rises and falls a little.
  float fromShore = -min(fromLagoonShore, 0.0);
  float beach = LAGOON_BEACH_FALLS_TO * (1.0 - exp(-fromShore / 24.0));
  float shelf = -smin(-beach, -(LAGOON_SHELF_DEPTH + 0.012 * fromShore), 0.5);
  // (its edge runs in lobes: a broad wander and a finer one. What only the lagoon has is not worked out where there is
  // none of it: the program asks for the ground's height a million times and more as the page starts.)
  float shelfEnds = LAGOON_SHELF_WIDTH + (fromShore > 0.0
    ? 7.0 * gardenMounds(x + 71.0, z - 43.0) + 5.0 * sin(x * 0.11 + 0.8) * sin(z * 0.097 + 2.4)
    : 0.0);
  float inBasin = smoothstep(shelfEnds, shelfEnds + 20.0, fromShore);
  float depth = shelf + (LAGOON_DEPTH - LAGOON_SHELF_DEPTH) * inBasin
    - (inBasin > 0.0 ? 0.5 * gardenMounds(x * 0.6 + 19.0, z * 0.6 - 7.0) * inBasin : 0.0);
  // The way in from the inlet: along the inlet's line the floor is as deep as the basin all the way to the sandbar.
  // Its sides are broad, some fifteen degrees of the turn, and wander: cut as the inlet is cut through the
  // sandbar (passChannel), they were two straight ledges of bare rock across the lagoon's shelf.
  // (Broad only out in the lagoon, from WAY_IN_BROADENS_FROM metres off its shore: at the shore, and through the
  // land, the inlet is as narrow as passChannel cuts it, which is what the sea's own knowledge of the shore goes
  // by (shore.glsl). Where the broad sides reached the shore the tips of the island's two horns sank, and the sea
  // went on running its waves up beaches that were no longer there.)
  float broadWayIn = fromShore > WAY_IN_BROADENS_FROM
    ? smoothstep(CHANNEL_EDGE - 0.022 + 0.008 * gardenMounds(x * 1.7 + 40.0, z * 1.7 - 90.0),
      CHANNEL_EDGE + CHANNEL_EDGE_WIDTH,
      0.5 + 0.5 * cos(direction - CHANNEL_DIRECTION - 0.05 * sin(distanceFromCentre * 0.05)))
      * smoothstep(WAY_IN_BROADENS_FROM, WAY_IN_BROAD_BY, fromShore)
    : 0.0;
  float wayIn = max(inlet, broadWayIn);
  depth = mix(depth, max(depth, LAGOON_DEPTH), wayIn);
  // The patch reefs: the tops of an uneven pattern of mounds, in the basin only. Broad mounds, which the
  // ground's squares can draw round; the steep-sided, flat-topped heads that stand on and among them are the
  // coral heads, which are models (reef/reef-layout.ts). (As knolls of the ground itself, four of its squares
  // across, they were plainly a few flat faces each.)
  float patchReefs = inBasin > 0.0
    ? PATCH_REEF_HEIGHT * smoothstep(0.1, 0.45, gardenMounds(x - 211.0, z + 97.0)) * inBasin
    : 0.0;
  // The deep hole: steep-sided, its rim a little out of round. No patch reef stands in it.
  float holeAcross = x - holeX();
  float holeAlong = z - holeZ();
  float fromItsMiddle = sqrt(holeAcross * holeAcross + holeAlong * holeAlong);
  float fromHole = fromItsMiddle < HOLE_RADIUS + 11.0
    ? fromItsMiddle + 3.0 * sin(atan(holeAlong, holeAcross) * 3.0 + 1.0)
    : fromItsMiddle;
  float hole = (HOLE_DEPTH - LAGOON_DEPTH) * (1.0 - smoothstep(0.5 * HOLE_RADIUS, HOLE_RADIUS, fromHole));
  patchReefs *= smoothstep(HOLE_RADIUS, HOLE_RADIUS + 8.0, fromHole);
  // (on the land side the beach keeps rising, 1 in 5, until it meets the plateau)
  return 0.2 * max(fromLagoonShore, 0.0) - depth - hole + patchReefs;
}

// The height of the land, from the ocean's beach over the low plateau (atolls are flat) to the lagoon's beach and floor.
float landHeight(float x, float z, float direction, float distanceFromCentre, float offshore, float inlet) {
  float lagoon = lagoonHeight(x, z, direction, distanceFromCentre, offshore + landW(direction), inlet);
  float rolls = 0.5 * sin(x * 0.13 + 1.0) * sin(z * 0.11);
  float bumps = 0.35 * sin(x * 0.31) * cos(z * 0.27);
  float plateau = PLATEAU_HEIGHT + rolls + bumps;
  float oceanBeachToPlateau = smin(shoreHeight(x, z, direction, distanceFromCentre, offshore), plateau, 0.5);
  return smin(oceanBeachToPlateau, lagoon, 0.5);
}

// The height of the ground at (x, z).
float hgt(float x, float z) {
  float distanceFromCentre = sqrt(x * x + z * z);
  float direction = atan(z, x);
  // metres outside the ocean shoreline (negative inland)
  float offshore = distanceFromCentre - islandR(direction);
  float inlet = offshore < INLET_ENDS ? passChannel(direction, distanceFromCentre, 0.0) : 0.0;

  // The land. So far off its beach that the beach's slope is below everything, it is not worked out.
  float land = offshore < BEACH_SLOPE_ENDS
    ? landHeight(x, z, direction, distanceFromCentre, offshore, inlet)
    : -SEA_FLOOR_DEPTH;

  // The ocean side: the reef. More than REEF_FALLS_FROM inland it falls away steeply, so that it stays out of the lagoon;
  // and so far inland that it is below everything, it is not worked out.
  float inlandFall = 2.0 * max(-REEF_FALLS_FROM - offshore, 0.0);
  float reefFlat = inlandFall < SEA_FLOOR_DEPTH + 4.0
    ? reefHeight(x, z, direction, distanceFromCentre, offshore, inlet) - inlandFall
    : -SEA_FLOOR_DEPTH;

  // The sandbank: a low dome in the lagoon.
  float dx = x - sandbankX();
  float dz = z - sandbankZ();
  float sandbank = SANDBANK_HEIGHT * (1.0 - (dx * dx + dz * dz) / SANDBANK_RADIUS_SQUARED);

  return max(max(max(land, reefFlat), sandbank), -SEA_FLOOR_DEPTH);
}
