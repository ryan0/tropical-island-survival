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

// How much of a swell comes to a side of the atoll, by how squarely that side faces it: 1 head on, 0 where the swell runs
// along the reef, -1 straight behind the atoll. It bends round the reef into the lee and spreads thinner all the way,
// and a third of its height is left where the two ends of it meet. (Told by the south alone, both swells came
// into the lee at two thirds, and broke there in lone pieces.)
const float LEFT_IN_THE_LEE = 0.3;
const float LEE_IS_WHOLE = -0.9;
const float SWELL_IS_WHOLE = 0.8;
float comesRoundTo(float facing) {
  return mix(LEFT_IN_THE_LEE, 1.0, smoothstep(LEE_IS_WHOLE, SWELL_IS_WHOLE, facing));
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
float stageBy(float sinceBreaking, float lipFall, float before, float after) {
  return min(sinceBreaking, 0.0) / before + clamp(sinceBreaking, 0.0, lipFall) / lipFall
    + max(sinceBreaking - lipFall, 0.0) / after;
}
float stageOf(float sinceBreaking, float lipFall) {
  return stageBy(sinceBreaking, lipFall, SECONDS_A_STAGE_BEFORE, SECONDS_A_STAGE_AFTER);
}
// (The small wave that breaks on the sand is as much quicker about it as small things fall sooner.)
const float SHORE_SECONDS_A_STAGE_BEFORE = 1.0;
const float SHORE_SECONDS_A_STAGE_AFTER = 0.80;
float shoreStageOf(float sinceBreaking, float lipFall) {
  return stageBy(sinceBreaking, lipFall, SHORE_SECONDS_A_STAGE_BEFORE, SHORE_SECONDS_A_STAGE_AFTER);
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

// Whether the water is shallow enough here for a wave to stand up in and break, 0 to 1: none does where it is much deeper
// than the depth it breaks in. (A wave broken by the corner of a reef runs on over the deep passage beside it: it went
// on throwing its lip there, a scrap of white water alone in the blue.)
const float STANDS_UP_IN = 1.6;
const float TOO_DEEP_IN = 2.3;
float shallowEnoughFor(float breakingDepth, float depth) {
  return 1.0 - smoothstep(STANDS_UP_IN, TOO_DEEP_IN, depth / max(breakingDepth, 0.1));
}

// How far a wave has turned into white water, 0 to 1.
float brokenAt(float crestStage) {
  return smoothstep(0.8, 1.7, crestStage);
}

// ---- How heavy a wave breaks ----

// Waves break on a scale from soft to heavy, 0 to 1, which breaker-shapes.ts gives its shapes: at 0 the crest spills down
// a sloping face; at a quarter it throws a small lip, which lands high up and crumbles on down; at a half the lip falls to
// the foot; at three quarters there is an open tube behind it; and at 1 a thick ledge of water goes over whole.
//
// What sets it first is how abruptly the floor rises under the wave, for how steep the wave is: the rise along the wave's
// own way over the square root of its height for its length in deep water (the surf similarity: docs/research/
// breaking-wave-shapes.md). A wave is DEEP_LENGTH metres long there for each second and second of its period.
const float DEEP_LENGTH = 1.56;
float surfSimilarity(float shoaling, float breakingDepth, float breakerHeight, float period) {
  float rise = LAST_SHOALING / max(swellSpeed(breakingDepth) * shoaling, 0.1);
  return rise * period * sqrt(DEEP_LENGTH / max(breakerHeight, 0.05));
}
// It is soft below the first of these, and each doubling takes it so much further up the scale.
const float SOFT_BELOW = 0.68;
const float HEAVIER_BY_DOUBLING = 0.38;
// A small wave has less behind it: softer by so much, for one under half a metre.
const float SMALL_WAVES_SOFTER = 0.14;
// And the rest is chance. Each wave is a little heavier or softer than the last, and each is so by stretches of its crest,
// 36 m long and 13, which lie elsewhere for the next: by up to so much either way.
const float CHANCE_BY_WAVE = 0.20;
const float CHANCE_ALONG_CREST = 0.22;
float heavierByChance(float th, float wavesGoneBy, float variety) {
  float ofThisWave = 0.6 * sin(wavesGoneBy * 2.4 + variety) + 0.4 * sin(wavesGoneBy * 5.3 + 1.7);
  float ofThisStretch = 0.65 * sin(th * 47.0 + wavesGoneBy * 2.9 + 1.3 * sin(th * 19.0 - wavesGoneBy * 1.1))
    + 0.35 * sin(th * 127.0 - wavesGoneBy * 4.1);
  return CHANCE_BY_WAVE * ofThisWave + CHANCE_ALONG_CREST * ofThisStretch;
}
float heavinessOf(float similarity, float breakerHeight, float th, float wavesGoneBy, float variety) {
  float byFloor = HEAVIER_BY_DOUBLING * log2(max(similarity, 0.05) / SOFT_BELOW);
  float small = SMALL_WAVES_SOFTER * (1.0 - smoothstep(0.5, 1.5, breakerHeight));
  return clamp(byFloor - small + heavierByChance(th, wavesGoneBy, variety), 0.0, 1.0);
}
// The small wave that breaks on the sand is mostly a soft one, and curls over here and there: chance has more of a say in
// it, for the sand lies steeper here than there, and the last wave runs back under it or does not.
const float SHORE_WAVE_WEIGHS = 0.27;
const float SHORE_CHANCE = 1.35;
float shoreHeavinessOf(float th, float wavesGoneBy, float variety) {
  return clamp(SHORE_WAVE_WEIGHS + SHORE_CHANCE * heavierByChance(th, wavesGoneBy, variety), 0.0, 1.0);
}

// How much of a lip a wave so heavy throws, 0 to 1; and whether it falls clear, to the foot of the wave (1), or its
// white goes down the wave's own face as a roller (0). (That is soon decided: a wave between the two was half white from
// the foot up, as a lace on clear water.)
float throwsLip(float heaviness) {
  return smoothstep(0.06, 0.26, heaviness);
}
float fallsClear(float heaviness) {
  return smoothstep(0.36, 0.43, heaviness);
}

// The whole of a wave goes by the stage its crest has reached, and so holds its shape as it travels. This is how long
// ago the wave whose crest went by here `sinceCrest` seconds ago broke, where one whose crest is here now broke
// `sinceBreakingHere` ago. (Far from the crest it no longer matters.)
const float CREST_MATTERS_WITHIN = 3.0;
float crestSinceBreaking(float sinceBreakingHere, float sinceCrest) {
  return sinceBreakingHere + clamp(sinceCrest, -CREST_MATTERS_WITHIN, CREST_MATTERS_WITHIN);
}

// ---- The swash ----

// Each wave throws a sheet of water up the beach. It runs up as a ball is thrown, slowed by its own weight alone, and
// slides back more slowly, for the sand holds it. How high it gets, in metres above the still sea, is its `reach`; the
// beach rises BEACH_RISES metres to the metre there (the slope of shore.glsl's beach at its waterline).
const float BEACH_RISES = 0.18;
const float SLIDES_BACK_SLOWER = 2.2;
// (the foot of the white water, which throws it, is so many seconds ahead of the wave's crest)
const float FOOT_AHEAD_OF_CREST = 0.60;
float beachRises() { return BEACH_RISES; }

// How long a sheet takes to its highest, in seconds, and how long to slide back.
float sheetRisesFor(float reach) {
  return sqrt(2.0 * max(reach, 0.01) / GRAVITY) / BEACH_RISES;
}
float sheetSlidesFor(float reach) {
  return SLIDES_BACK_SLOWER * sheetRisesFor(reach);
}
// How far on it is, `since` seconds after its wave came to the waterline: 0 as it starts up the sand, 1 at its
// highest, 2 when it has gone.
float sheetIsOn(float since, float reach) {
  float rises = sheetRisesFor(reach);
  return clamp(since / rises, 0.0, 1.0) + clamp((since - rises) / sheetSlidesFor(reach), 0.0, 1.0);
}
// And how high its edge then stands. It sets out from below the still sea and slides back there: the sea has just drawn
// down before the wave, and from the still sea's line a sheet had its first metre all at once.
const float SETS_OUT_BELOW = 0.16;
float sheetEdge(float reach, float on) {
  return (reach + SETS_OUT_BELOW) * (1.0 - (1.0 - on) * (1.0 - on)) - SETS_OUT_BELOW;
}

// One wave's reach: `fullReach` is the swell's there, before sets, and each wave has its own size.
float reachOfSheet(float fullReach, float th, float wavesGoneBy, float variety) {
  return sizeAlongCrest(fullReach * setShare(wavesGoneBy, variety), th + PEAKS_SHIFT * wavesGoneBy, variety);
}
// Which wave is the last that may have thrown a sheet by now, for its foot comes before its crest and may be early here;
// and the seconds since a wave's foot came to the waterline. turnsAtWaterline counts the swell's crests that have, whole
// and part.
const float EARLIEST_FOOT = 1.1;   // FOOT_AHEAD_OF_CREST and the most that crestIsLate can be early, with a little over
float lastAtWaterline(float turnsAtWaterline, float period) {
  return floor(turnsAtWaterline + EARLIEST_FOOT / period);
}
float sinceAtWaterline(float turnsAtWaterline, float wavesGoneBy, float period, float th, float variety) {
  return (turnsAtWaterline - wavesGoneBy) * period - crestIsLate(th, wavesGoneBy, variety) + FOOT_AHEAD_OF_CREST;
}

// Between two sheets the sea's edge never stands. The water a wave has brought runs off the beach until the next one is
// near, and the edge goes down the sand after it, below the still sea; then the next wave's foot lifts it. This is how
// high it then stands (metres above the still sea), for a swell that reaches so high there before sets.
// (Left at the still sea's level with a finger's breadth of lapping, the shallows stood like a pond's for half of every
// eleven seconds.)
const float DRAWS_DOWN = 0.40;   // of a wave's reach
const float LIFTED_BY_FOOT = 0.10;
const float LIFTED_IN = 0.16;   // of the time from one wave to the next
float edgeBetweenSheets(float fullReach, float turnsAtWaterline, float period, float variety) {
  float turns = turnsAtWaterline + FOOT_AHEAD_OF_CREST / period;
  float onItsWay = turns - floor(turns);
  float lifted = smoothstep(0.0, LIFTED_IN, onItsWay) * (1.0 - clamp((onItsWay - LIFTED_IN) / (1.0 - LIFTED_IN), 0.0, 1.0));
  return fullReach * setShare(turns, variety) * (lifted * (DRAWS_DOWN + LIFTED_BY_FOOT) - DRAWS_DOWN);
}

// How far up the beach one swell's water is running (metres above sea level). (Two of its waves are asked: the last may
// be a little late here, with the sheet of the one before still on the sand.)
float runUpOf(float fullReach, float th, float turnsAtWaterline, float period, float variety) {
  float last = lastAtWaterline(turnsAtWaterline, period);
  float reach = reachOfSheet(fullReach, th, last, variety);
  float reachBefore = reachOfSheet(fullReach, th, last - 1.0, variety);
  float on = sheetIsOn(sinceAtWaterline(turnsAtWaterline, last, period, th, variety), reach);
  float onBefore = sheetIsOn(sinceAtWaterline(turnsAtWaterline, last - 1.0, period, th, variety), reachBefore);
  return max(max(sheetEdge(reach, on), sheetEdge(reachBefore, onBefore)), 0.0);
}

// ---- The chop ----

// How much of the wind's chop stands in water so deep and so far off the beach, 0 to 1: it dies in the shallows.
float chopStandsAt(float depth, float offBeach) {
  return smoothstep(0.15, 1.7, depth) * smoothstep(1.0, 12.0, offBeach);
}
// And how open the sea is to the wind there: 0 behind the reef, 1 outside it. alongReef is shore.glsl's.
float chopIsOpen(float alongReef) {
  return smoothstep(88.0, 135.0, alongReef);
}

// ---- The lagoon ----

// The ocean's mesh ends so far inside the ocean's shoreline (metres), and the lagoon's begins there: across the inlet
// through the sandbar the two are one sheet of water, and the wind's chop runs through from the one into the other.
const float LAGOON_BEGINS_INSIDE = 9.0;
float metresInLagoon(float shoreline, float distanceFromCentre) {
  return max(shoreline - LAGOON_BEGINS_INSIDE - distanceFromCentre, 0.0);
}
// The lagoon has no ocean beach to be off: over its first metres it comes to count as this far off one.
const float LAGOON_COUNTS_AS_OFF_BEACH = 60.0;
float offBeachInLagoon(float offBeach, float metresIn) {
  return mix(offBeach, LAGOON_COUNTS_AS_OFF_BEACH, smoothstep(0.0, 14.0, metresIn));
}
// How closed in the lagoon is, so many metres from the inlet and so many in from the ocean's mesh: 0 in the inlet, where the
// reef flat's chop comes through, 1 where the lagoon has only what its own wind raises. (What comes through a gap spreads
// out in a fan, and lies down as it goes.)
float lagoonIsClosedIn(float fromInlet, float metresIn) {
  return smoothstep(6.0, 50.0, fromInlet) * smoothstep(0.0, 8.0, metresIn);
}
// And how much of the lagoon's chop its wind has raised by so many metres down the wind of the middle: little under the
// windward shore, all of it on the far side.
float lagoonsWindHasRaised(float downwind) {
  return mix(0.45, 1.0, smoothstep(-75.0, 60.0, downwind));
}
