// The shape of one wave of the swell, from the open sea to the beach. Shared with the program like timing.glsl, which it
// needs: only float functions of float arguments and float constants may be written here.
//
// One shape serves for all of a wave's life: the solitary wave, a crest that falls away to either side of itself as
// 1 / cosh squared. In deep water its crests are so long that a train of them is a rolling swell; over a reef the
// water's depth draws them together into the narrow peaks, with long flat water between, that real swell comes to.
// Close to breaking the front draws together and the back draws out; and white water is the same shape with a short
// steep front and a long back. The wave stands its whole height from trough to crest throughout.
//
// Distances are metres. `fromCrest` is ahead of the crest, the way the wave travels, below 0, and behind it above.

// How far from the crest a wave has fallen to four tenths of its height, on either side, while it is still even: by
// the water's depth, as a solitary wave has it, and never so far that one wave runs into the next.
const float LENGTHS_IN_A_WAVE = 6.0;
const float NARROWEST_CREST = 0.9;
float crestHalfLength(float height, float depth, float wavelength) {
  float felt = max(depth, 0.1);
  float solitary = max(sqrt(1.333 * felt * felt * felt / max(height, 0.05)), NARROWEST_CREST * height + 0.25);
  float longest = wavelength / LENGTHS_IN_A_WAVE;
  return solitary * longest / sqrt(solitary * solitary + longest * longest);
}

// The same for its front and for its back, as it steepens towards breaking and turns into white water. (The front of
// white water leans a hand or two for each foot it stands; behind it the water falls away over some metres.)
const float FRONT_DRAWS_IN = 0.40;
const float BACK_DRAWS_OUT = 1.5;
float frontLengthOf(float halfLength, float height, float steepening, float whiteWater) {
  return mix(halfLength * mix(1.0, FRONT_DRAWS_IN, steepening), 0.12 + 0.42 * height, whiteWater);
}
float backLengthOf(float halfLength, float height, float steepening, float whiteWater) {
  return mix(halfLength * mix(1.0, BACK_DRAWS_OUT, steepening), 1.2 + 4.5 * height, whiteWater);
}

// The shape: 1 at the crest, falling to nothing on either side. The very top is level for so many metres either way: the
// front of a wave on the shore is a foot long, and between the sea's rows of corners its crest had been cut down to teeth.
const float CREST_LEVEL_WITHIN = 0.12;
float waveShape(float fromCrest, float frontLength, float backLength) {
  float lengths = max(abs(fromCrest) - CREST_LEVEL_WITHIN, 0.0) / mix(frontLength, backLength, step(0.0, fromCrest));
  float grown = exp(min(lengths, 12.0));
  float cosh2 = grown + 1.0 / grown;
  return 4.0 / (cosh2 * cosh2);
}

// How far the water between crests lies under the still sea: the crests hold what the troughs have lost.
float troughUnder(float height, float halfLength, float wavelength) {
  return height * min(2.0 * halfLength / wavelength, 0.4);
}

// A steepening wave sucks the water down before its feet: by this much, at its front's own length ahead and beyond.
const float SUCKS_DOWN = 0.13;
float suckedDown(float fromCrest, float height, float frontLength, float steepening) {
  float ahead = (fromCrest + 3.0 * frontLength) / (1.6 * frontLength + 1.5);
  return SUCKS_DOWN * height * steepening * exp(-ahead * ahead);
}

// ---- Once it has broken ----

// White water loses height fast as it tumbles, down to a low wave that carries on over the flat: this high, so many
// seconds after the wave broke.
const float TUMBLES_DOWN_OVER = 2.6;
float whiteWaterHeight(float breakerHeight, float sinceBreaking) {
  float carriesOn = 0.16 + 0.15 * breakerHeight;
  return min(carriesOn + 0.75 * breakerHeight * exp(-max(sinceBreaking - 0.4, 0.0) / TUMBLES_DOWN_OVER), breakerHeight);
}

// The shore break: where the sand rises to the beach what is left of the wave stands up again, up to three times as
// high as it crossed the flat, until the water is too shallow to carry it and it breaks on the sand. This is how far
// that has gone: 0 out on the flat, 1 in the last metre or two.
float shoreBreakAt(float depthAtBeach) {
  return 1.0 - smoothstep(0.35, 1.3, depthAtBeach);
}
// The highest wave water that shallow can carry.
float highestCarried(float depthAtBeach) {
  return 0.72 * depthAtBeach + 0.04;
}

// White water tumbles on for a while where the water deepens: it loses its height slowly. So of the depth it feels
// this share is that of the water so many metres further out, where the wave has just been, if that was shallower.
// (Without it a wall of white water was gone within a stride or two behind the reef's crest.)
const float WHITE_RUNS_ON = 12.0;
const float WHITE_REMEMBERS = 0.65;
float whiteRunsOn() { return WHITE_RUNS_ON; }
float depthWhiteFeels(float depth, float depthFurtherOut) {
  return mix(depth, min(depth, depthFurtherOut), WHITE_REMEMBERS);
}

// Whether a broken wave is white water still, 0 to 1. Where the reef falls away again behind the break the low wave
// that is left runs on green: it is white only where it stands high for the water it is in.
float whiteWaterAt(float broken, float height, float depth) {
  return broken * smoothstep(0.34, 0.60, height / max(depth, 0.1));
}
