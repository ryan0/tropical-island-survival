// The noise the ground's own patterns are made of, and how much of a pattern a dot can still show.

// 0 to 1 with one rise and fall to a cell of p, as noise() gives; read from a picture of such noise (ground-noise.ts), for
// the ground asks for it some fifty times a dot, and worked out by arithmetic that was the dearest thing it did on the
// phone. The picture repeats every GROUND_NOISE_PERIOD cells, and has no mipmaps, so that it may be read inside a branch.
uniform sampler2D uGroundNoise;
float groundNoise(vec2 p) {
  return texture2D(uGroundNoise, p * (1.0 / GROUND_NOISE_PERIOD)).r;
}

// A pattern begins to go where a dot takes in the first of these of its cells, and is gone at the second; and how far the
// noise mostly strays from its middle.
const vec2 PATTERN_GOES = vec2(0.6, 1.8);
const float NOISE_STRAYS = 0.2;

// How much of the ground a dot shows, along its longer way (m): point-shown.glsl measures it before anything is drawn.
float groundInADot = 0.0;
vec2 groundStepX = vec2(0.0);   // the same, as the ways from this dot to the next across the picture and up it
vec2 groundStepY = vec2(0.0);

// How much of a pattern of so many cells a metre a dot can still show: 1, all of it, to 0 where one dot takes in cells of
// it. (The noise has no smaller copies of itself to be read far off. Seen from a beach at a slant, in the half-sized
// picture of what is under the sea, a dot is a stride of the floor long: without this it caught one point of a pattern as
// fine as a hand and another at the next step, and the edges of the turtle grass and the reef were blocks that crawled.)
float patternShown(float cellsAMetre) {
  return 1.0 - smoothstep(PATTERN_GOES.x, PATTERN_GOES.y, groundInADot * cellsAMetre);
}

// Where a pattern is cut at a level, how much softer the cut is for the part of it that no longer shows: a dot then takes
// in both sides of many small edges. strength: how strongly the pattern has a say in what is cut.
float softerCut(float strength, float shown) {
  return NOISE_STRAYS * strength * (1.0 - shown);
}

// Three octaves of it, as fbm() is of noise(): each at twice the frequency and half the strength of the last,
// turned so that the octaves' grids never line up.
float groundFbm(vec2 p) {
  mat2 nextOctave = mat2(1.6, 1.2, -1.2, 1.6);
  vec2 second = nextOctave * p + vec2(3.1, 1.7);
  vec2 third = nextOctave * second + vec2(3.1, 1.7);
  return (0.5 * groundNoise(p) + 0.25 * groundNoise(second) + 0.125 * groundNoise(third)) / 0.875;
}
