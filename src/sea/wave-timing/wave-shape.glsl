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

// ---- The shore break ----

// The wave that broke on the reef crosses the flat as a low green swell. Where the sand rises to the beach it stands up
// again, to so many times that height and no higher than this (metres), and breaks once more, on the sand: a small wave
// with a breaking of its own, told in stages as the reef's is. (It was the reef's bore still, and so was white from its
// foot to its back wherever it stood: a bolster rolled up the beach.)
// (The short waves the wind raises have little water behind them, and hardly grow.)
const float SHORE_WAVE_GROWS = 1.8;
const float SHORE_WINDSWELL_GROWS = 1.1;
const float SHORE_WAVE_AT_MOST = 0.95;
float shoreBreakerHeight(float runsInHigh, float canPlunge) {
  return min((canPlunge > 0.5 ? SHORE_WAVE_GROWS : SHORE_WINDSWELL_GROWS) * runsInHigh, SHORE_WAVE_AT_MOST);
}
// The highest wave water that shallow can carry; and the depth in which a wave so high breaks, which is the other way about.
const float CARRIES_BY_DEPTH = 0.72;
const float CARRIES_AT_LEAST = 0.04;
float highestCarried(float depthAtBeach) {
  return CARRIES_BY_DEPTH * depthAtBeach + CARRIES_AT_LEAST;
}
float shoreBreakingDepth(float shoreBreaker) {
  return max(shoreBreaker - CARRIES_AT_LEAST, 0.05) / CARRIES_BY_DEPTH;
}
// It grows to that over the last so many metres of depth before.
const float SHORE_WAVE_GROWS_OVER = 0.9;
float shoreWaveHeight(float runsInHigh, float shoreBreaker, float depthAtBeach) {
  float breaksIn = shoreBreakingDepth(shoreBreaker);
  float grown = 1.0 - smoothstep(breaksIn, breaksIn + SHORE_WAVE_GROWS_OVER, depthAtBeach);
  return min(mix(runsInHigh, shoreBreaker, grown), highestCarried(depthAtBeach));
}

// shore.glsl's beach: s metres off it the sea is BEACH_CURVE_DEPTH * ((1 + s / BEACH_CURVE_LENGTH)^2 - 1) deep. The
// waves read the curve backwards: how far off the beach it is so deep. (Both numbers are shore.glsl's: keep them the same.)
const float BEACH_CURVE_LENGTH = 55.0;
const float BEACH_CURVE_DEPTH = 5.0;
float offBeachWhereDeep(float depth) {
  return BEACH_CURVE_LENGTH * (sqrt(max(1.0 + depth / BEACH_CURVE_DEPTH, 0.04)) - 1.0);
}

// How many seconds ago a wave that breaks in water `breaksIn` deep did, on its way to where the beach is `depthAtBeach`
// deep; `speed` is its own there. Negative: it has that long still to go.
float sinceShoreBreaking(float breaksIn, float depthAtBeach, float speed) {
  return (offBeachWhereDeep(breaksIn) - offBeachWhereDeep(depthAtBeach)) / speed;
}

// It does not go over all along at once: it starts in places a few metres apart, others with every wave, and spreads
// from them. By how many seconds this wave breaks sooner or later in this direction than the depth has it.
// (The wind's short waves are the more uneven: some of a crest is white before the rest, and some runs up the sand clear.)
const float SHORE_WAVE_STARTS = 0.42;
const float SHORE_WINDSWELL_STARTS = 1.5;
float shoreBreaksLate(float th, float wavesGoneBy, float canPlunge) {
  float starts = sin(th * 97.0 + wavesGoneBy * 4.3 + 1.7 * sin(th * 41.0 - wavesGoneBy * 1.9));
  float unevenly = sin(th * 263.0 - wavesGoneBy * 2.7);
  return (canPlunge > 0.5 ? SHORE_WAVE_STARTS : SHORE_WINDSWELL_STARTS) * (0.7 * starts + 0.3 * unevenly);
}

// How far it has turned white, 0 to 1, by the stage of that breaking: one that can throw a lip when that has landed, as on
// the reef; the wind's short waves crumble, from the first and slowly.
const float SHORE_WINDSWELL_WHITENS_IN = 2.6;
float shoreWaveIsWhite(float shoreStage, float canPlunge) {
  return canPlunge > 0.5 ? smoothstep(0.8, 1.7, shoreStage) : smoothstep(0.0, SHORE_WINDSWELL_WHITENS_IN, shoreStage);
}

// How much of the reef's white is left on a wave as the beach nears, by the stage of its breaking there: one that will throw
// a lip there has none of it, and whitens by that breaking alone. (A wave about to break always stands high for its water,
// which is what the reef's white is told by: it whitened a second early, went green as it stood up, and then broke.)
const float REEFS_WHITE_GOES_FROM = -1.8;
const float REEFS_WHITE_IS_GONE = -0.8;
float reefsWhiteLeft(float shoreStage, float canPlunge) {
  return 1.0 - canPlunge * smoothstep(REEFS_WHITE_GOES_FROM, REEFS_WHITE_IS_GONE, shoreStage);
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
