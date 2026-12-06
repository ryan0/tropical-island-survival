// One round of making the gentle floor's picture (gentle-floor-picture.ts): the ground's height with its steep
// places filled in, so that it nowhere falls faster than GENTLE_FLOOR_FALLS.
//
// The first round takes the ground from the floor's height picture, which is finer: each dot is the highest of
// the ground's dots under it, and no higher than GENTLE_FLOOR_NO_HIGHER. Each round after raises every dot to
// within reach of its eight neighbours uJump dots off: no lower than each of them, less what the ground may
// fall over the distance.
//
// Needs the defines GENTLE_FLOOR_SIZE (the picture's dots across), GENTLE_FLOOR_METRES_A_DOT, GENTLE_FLOOR_FALLS
// and GENTLE_FLOOR_NO_HIGHER.

uniform sampler2D uHeights;   // the floor's height picture on the first round, the round before's picture after
uniform float uFromGround;    // 1 on the first round
uniform float uJump;          // how many dots off the neighbours are

const float CORNERWISE = 1.41421;

// A neighbour's height, less what the ground may fall on the way here. towards: the neighbour's place from this
// one, in jumps.
float withinReachOf(vec2 uv, vec2 towards) {
  float fallsOnTheWay = GENTLE_FLOOR_FALLS * GENTLE_FLOOR_METRES_A_DOT * uJump * length(towards);
  return texture2D(uHeights, uv + towards * uJump / GENTLE_FLOOR_SIZE).r - fallsOnTheWay;
}

void main() {
  vec2 uv = gl_FragCoord.xy / GENTLE_FLOOR_SIZE;
  float height = texture2D(uHeights, uv).r;
  if (uFromGround > 0.5) {
    // (the ground's dots under this one: a quarter of a dot to each side of its middle)
    float aside = 0.25 / GENTLE_FLOOR_SIZE;
    height = max(
      max(texture2D(uHeights, uv + vec2(aside, aside)).r, texture2D(uHeights, uv + vec2(-aside, aside)).r),
      max(texture2D(uHeights, uv + vec2(aside, -aside)).r, texture2D(uHeights, uv + vec2(-aside, -aside)).r));
    height = min(height, GENTLE_FLOOR_NO_HIGHER);
  } else {
    height = max(height, max(
      max(withinReachOf(uv, vec2(1.0, 0.0)), withinReachOf(uv, vec2(-1.0, 0.0))),
      max(withinReachOf(uv, vec2(0.0, 1.0)), withinReachOf(uv, vec2(0.0, -1.0)))));
    height = max(height, max(
      max(withinReachOf(uv, vec2(1.0, 1.0)), withinReachOf(uv, vec2(-1.0, 1.0))),
      max(withinReachOf(uv, vec2(1.0, -1.0)), withinReachOf(uv, vec2(-1.0, -1.0)))));
  }
  gl_FragColor = vec4(height, 0.0, 0.0, 1.0);
}
