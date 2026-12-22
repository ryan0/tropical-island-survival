// How high in the sky each row of a sky picture looks: cloud-bake.frag.glsl draws it so, and sky-picture.glsl reads
// it back so. Most of the clouds one sees stand within a hand's breadth of the horizon, so the rows lie close there
// and wide overhead.
//
// Needs QUARTER_TURN from the turns chunk.

// How far apart the rows are at the horizon, as a share of what they would be if all lay evenly.
const float ROWS_AT_HORIZON = 0.25;

// The elevation (radians) that a row looks at. up: 0 the lowest row .. 1 the highest.
float elevationOfRow(float up) {
  return QUARTER_TURN * (ROWS_AT_HORIZON * up + (1.0 - ROWS_AT_HORIZON) * up * up);
}

// The row that looks at an elevation: 0 the lowest .. 1 the highest.
float rowOfElevation(float elevation) {
  float squared = ROWS_AT_HORIZON * ROWS_AT_HORIZON + 4.0 * (1.0 - ROWS_AT_HORIZON) * elevation / QUARTER_TURN;
  return (sqrt(squared) - ROWS_AT_HORIZON) / (2.0 * (1.0 - ROWS_AT_HORIZON));
}
