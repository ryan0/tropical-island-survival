// Where the edge of a sheet of the swash lies on the ocean's beach. The sand's shader draws the sheet by it
// (swash-on-sand.glsl), and a footprint under the sheet is hidden by it (src/player/footprints.glsl).
//
// Needs groundNoise, the noise's picture (ground-noise.ts), and patternShown, how much of a pattern of so many cells a
// metre still shows here.

// How far its edge strays from a level line, in shares of its height: in tongues some strides across, in lobes within
// them, and in the finest a hand across. (Cells a metre.)
const vec3 TONGUES_A_METRE = vec3(0.21, 0.85, 3.1);
const vec3 TONGUES_STRAY = vec3(1.05, 0.24, 0.16);
// A sheet's edge strays along the beach, and by so much less up and down it: straying as much both ways, it left islands of
// foam ahead of itself.
const float STRAYS_DOWN_THE_SAND = 0.2;

// The height of a sheet's edge at xz for one that would stand level at `height`. (xz: drawn together down the sand, so.)
float sheetEdgeAt(vec2 xz, float height, float number) {
  vec3 strays = vec3(groundNoise(xz * TONGUES_A_METRE.x + number * vec2(3.7, 1.9)),
    groundNoise(xz * TONGUES_A_METRE.y + number * vec2(1.3, 5.1)),
    groundNoise(xz * TONGUES_A_METRE.z + number * vec2(7.7, 2.3))) - 0.5;
  strays.yz *= vec2(patternShown(TONGUES_A_METRE.y), patternShown(TONGUES_A_METRE.z));
  return height + max(height, 0.0) * dot(strays, TONGUES_STRAY);
}
