// The swell's timing: how big each wave is, how fast it travels, when it breaks, and how its breaking runs on.
// The wave shader (waves.glsl) and the program (wave-model.ts) must agree on all of it, so it is written once, here,
// and shared with the program as the island's shape is (tools/glsl-for-program-plugin.ts). Only float functions of
// float arguments and float constants may be written here. The wave's shape is in wave-shape.glsl, beside this.
//
// Distances are metres, times seconds, angles radians.

const float GRAVITY = 9.81;
// (a full turn under a name of its own: the shaders' shared one cannot be included in a file the program shares)
const float WAVE_TURN = 6.283185307179586;
const float WAVE_HALF_TURN = 3.141592653589793;

// ---- How fast a swell travels ----

// The swell feels no depth beyond DEEPEST_FELT.
const float DEEPEST_FELT = 12.0;
// A wave's crest stands on water of its own over the depth, and goes the faster for it: by about this much more
// depth. (Without it waves crawled over the reef's crest and up the beach at half the pace of real ones.)
const float CREST_STANDS_ON = 0.45;

// Metres a second, in water `depth` metres deep: a long wave travels at the square root of gravity times the depth.
float swellSpeed(float depth) {
  return sqrt(GRAVITY * (min(max(depth, 0.0), DEEPEST_FELT) + CREST_STANDS_ON));
}

// ---- How big each wave is ----

// A swell comes in sets: a few big waves, then a few about half as big. This is a wave's share of the swell's full size, by how
// many waves have gone by before it (whole for a wave, or part-way for the water between two). `variety` is the
// swell's own number, which gives each swell its own pattern.
const float WAVES_IN_A_SET = 4.5;
float setShare(float wavesGoneBy, float variety) {
  float sets = sin(WAVE_TURN * wavesGoneBy / WAVES_IN_A_SET + variety);
  // (and no two sets alike)
  float unevenness = sin(WAVE_TURN * wavesGoneBy / 2.9 + 2.0 * variety);
  return 0.72 + 0.22 * sets + 0.06 * unevenness;
}

// The size of one wave along its crest: big peaks, small shoulders. alongShore is where along the shore (an angle).
float sizeAlongCrest(float waveSize, float alongShore, float variety) {
  float peakWave = 0.5 + 0.5 * sin(alongShore * 18.0 + 2.5 * sin(alongShore * 6.0 + variety) + variety);
  float peaks = pow(max(peakWave, 1e-4), 2.2);
  float slowSwing = 0.5 + 0.5 * sin(alongShore * 9.0 + variety * 5.0);
  return waveSize * (0.77 + 0.36 * peaks + 0.18 * slowSwing);
}

// The size the swell's waves have about now: the set's share without any one wave's peaks. It sets how far the
// water draws down between crests.
float usualSizeOfWave(float fullSize, float turns, float variety) {
  return fullSize * setShare(turns, variety);
}

// Every wave has its own size: its share of the set, and its own peaks along its crest (each wave's peaks lie
// PEAKS_SHIFT further round the shore than the last one's). Half way between two crests the sizes meet, so that the
// surface has no step there. `turns` counts the swell's crests gone by, whole and part; `fullSize` is the swell's
// size here, before sets.
const float PEAKS_SHIFT = 2.4;
float sizeOfWave(float fullSize, float th, float turns, float variety) {
  float wavesGoneBy = floor(turns);
  float ownSize = sizeAlongCrest(fullSize * setShare(wavesGoneBy, variety), th + PEAKS_SHIFT * wavesGoneBy, variety);
  float betweenWaves = 0.95 * usualSizeOfWave(fullSize, turns, variety);
  return mix(ownSize, betweenWaves, smoothstep(0.75, 1.0, abs(turns - wavesGoneBy - 0.5) * 2.0));
}

// How much of a wave there is here: all of it round its crest, and none half way to the next wave's. (A wave that has
// drawn its back out before it breaks reaches further than that: what was left of it there, a few centimetres, ended in
// a step, and the line where it did flashed on the sea as it ran in with the swell.)
const float WAVE_ENDS_FROM = 0.55;
float reachOfWave(float turns) {
  return 1.0 - smoothstep(WAVE_ENDS_FROM, 1.0, abs(turns - floor(turns) - 0.5) * 2.0);
}

// The swell's size also swings gently along the shore, and the swing drifts.
float alongShoreSwing(float th, float t, float variety) {
  return 0.88 + 0.12 * sin(th * 13.0 + variety * 1.7 + t * 0.05);
}

// No crest is a ruled line: it runs a little ahead here and hangs back there. This is by how many seconds this wave
// is late in this direction.
float crestIsLate(float th, float wavesGoneBy, float variety) {
  return 0.30 * sin(th * 23.0 + wavesGoneBy * 2.1 + variety) + 0.10 * sin(th * 61.0 - wavesGoneBy * 3.7);
}

// How long ago the nearest crest of the swell went by a spot, in seconds: negative while it is still to come. `turns`
// counts the swell's crests gone by there, whole and part: a crest is due where it is a whole number and a half.
float secondsSinceCrest(float turns, float period, float th, float variety) {
  float wavesGoneBy = floor(turns);
  return (turns - wavesGoneBy - 0.5) * period - crestIsLate(th, wavesGoneBy, variety);
}

// ---- When a wave breaks ----

// A wave's size is its height, from trough to crest, in water 6 m deep. It grows as the water shallows (Green's law:
// as the depth to the power -1/4) and breaks where it is BREAKS_AT of the depth high. This is that depth. (2.0064 is
// 6^(1/4) / 0.78.)
const float BREAKS_AT = 0.78;
float breakingDepthOf(float waveSize) {
  return pow(max(waveSize, 1e-4) * 2.0064, 0.8);
}
float breakerHeightOf(float breakingDepth) {
  return BREAKS_AT * breakingDepth;
}

// Its height on its way in, before it breaks.
float shoaledHeight(float waveSize, float depth, float breakerHeight) {
  return min(waveSize * pow(6.0 / clamp(depth, 0.12, 6.0), 0.25), breakerHeight);
}

// The breaks picture (sea-floor-pictures.ts) keeps, for these four depths, how many seconds ago the swell first
// crossed water that shallow on its way to each spot: negative while that is still ahead of it.
const float BREAK_DEPTH_0 = 0.8;
const float BREAK_DEPTH_1 = 1.5;
const float BREAK_DEPTH_2 = 2.4;
const float BREAK_DEPTH_3 = 3.8;
float breakDepth0() { return BREAK_DEPTH_0; }
float breakDepth1() { return BREAK_DEPTH_1; }
float breakDepth2() { return BREAK_DEPTH_2; }
float breakDepth3() { return BREAK_DEPTH_3; }

// How many seconds ago a wave that breaks in water `breakingDepth` deep broke, on its way to a spot where the
// picture holds since0 to since3: read between the picture's four depths. Negative: it has that long still to go.
float sinceCrossing(float since0, float since1, float since2, float since3, float breakingDepth) {
  float share01 = clamp((breakingDepth - BREAK_DEPTH_0) / (BREAK_DEPTH_1 - BREAK_DEPTH_0), 0.0, 1.0);
  float share12 = clamp((breakingDepth - BREAK_DEPTH_1) / (BREAK_DEPTH_2 - BREAK_DEPTH_1), 0.0, 1.0);
  float share23 = clamp((breakingDepth - BREAK_DEPTH_2) / (BREAK_DEPTH_3 - BREAK_DEPTH_2), 0.0, 1.0);
  return mix(mix(mix(since0, since1, share01), since2, share12), since3, share23);
}

// How abruptly the floor rises to where a wave breaks: the seconds the wave takes over its last LAST_SHOALING
// metres of shoaling. A wave that meets a sudden shallow throws a lip; one that shoals gently crumbles.
const float LAST_SHOALING = 0.6;
float shoalingSeconds(float since0, float since1, float since2, float since3, float breakingDepth) {
  return sinceCrossing(since0, since1, since2, since3, breakingDepth + LAST_SHOALING)
    - sinceCrossing(since0, since1, since2, since3, breakingDepth);
}

// ---- How its breaking runs on ----

// A breaking wave's lip falls LIP_DROPS of the wave's height before it lands: freely, so in the time gravity takes.
const float LIP_DROPS = 0.9;
float lipDrops() { return LIP_DROPS; }
float lipFallSeconds(float breakerHeight) {
  return sqrt(2.0 * LIP_DROPS * max(breakerHeight, 0.05) / GRAVITY);
}

// A wave's breaking is told by its stage. Before it breaks the stage is negative: it steepens, and stands up. From
// 0 to 1 its lip is in the air; from 1 on it has landed, collapses, and runs in as white water. Before and after,
// a stage lasts these many seconds; in between, as long as the lip takes to fall.
const float SECONDS_A_STAGE_BEFORE = 1.7;
const float SECONDS_A_STAGE_AFTER = 1.2;
float secondsAStageAfter() { return SECONDS_A_STAGE_AFTER; }
float stageOf(float sinceBreaking, float lipFall) {
  return min(sinceBreaking, 0.0) / SECONDS_A_STAGE_BEFORE
    + clamp(sinceBreaking, 0.0, lipFall) / lipFall
    + max(sinceBreaking - lipFall, 0.0) / SECONDS_A_STAGE_AFTER;
}

// A wave that crumbles does not go white all along its crest at once: it starts in places and spreads from them. This is
// by how many seconds this wave breaks later in this direction than the depth has it. (One that throws a lip breaks by
// the reef's own points and bays: sea-floor-pictures.ts. canPlunge is the swell's own number, 1 for that one.)
const float CRUMBLES_LATE = 0.85;
float crumblesLate(float th, float wavesGoneBy, float canPlunge) {
  float starts = sin(th * 41.0 + wavesGoneBy * 4.3 + 1.7 * sin(th * 17.0 - wavesGoneBy * 1.9));
  float unevenly = sin(th * 113.0 - wavesGoneBy * 2.7);
  return (1.0 - canPlunge) * CRUMBLES_LATE * (1.0 + 0.75 * starts + 0.25 * unevenly);
}

// How far a wave has steepened towards breaking, 0 to 1: its front draws together and its back draws out, over the
// last four seconds.
float steepeningAt(float stage) {
  return smoothstep(-2.4, 0.0, stage);
}

// How far a wave that throws a lip stands as the breaker's own mesh shapes it, with an upright hollow face and then
// the lip (breaker-shapes.ts), 0 to 1: over its last two and a half seconds, and until its white water has settled.
float standsAsBreaker(float crestStage) {
  return smoothstep(-1.5, -0.1, crestStage) * (1.0 - smoothstep(2.4, 3.6, crestStage));
}

// How far a wave has turned into white water, 0 to 1.
float brokenAt(float crestStage) {
  return smoothstep(0.8, 1.7, crestStage);
}

// Whether a wave throws a lip (1) or crumbles (0), by the seconds its last shoaling takes (shoalingSeconds).
float plungingFor(float shoaling) {
  return 1.0 - smoothstep(1.5, 4.0, shoaling);
}

// The whole of a wave goes by the stage its crest has reached, and so holds its shape as it travels. This is how long
// ago the wave whose crest went by here `sinceCrest` seconds ago broke, where one whose crest is here now broke
// `sinceBreakingHere` ago. (Far from the crest it no longer matters.)
const float CREST_MATTERS_WITHIN = 3.0;
float crestSinceBreaking(float sinceBreakingHere, float sinceCrest) {
  return sinceBreakingHere + clamp(sinceCrest, -CREST_MATTERS_WITHIN, CREST_MATTERS_WITHIN);
}

// ---- The swash ----

// How far up the beach the water is running (metres above sea level): one pulse for each wave, as it arrives.
// turnsAtWaterline counts the swell's crests that have reached the waterline, whole and part.
float runUpOf(float fullSize, float th, float turnsAtWaterline, float period, float variety) {
  float share = sizeOfWave(fullSize, th, turnsAtWaterline, variety) / 1.65;
  float sinceCrest = (turnsAtWaterline - floor(turnsAtWaterline)) * period;
  float reach = min(1.9 * share * (1.0 + 1.8 * share), 1.0);
  return reach * smoothstep(0.0, 0.8, sinceCrest) * (1.0 - smoothstep(1.0, 3.1, sinceCrest));
}
