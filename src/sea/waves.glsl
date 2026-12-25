// The wave model: the height of the sea's surface at any point and moment, and the foam being made on it.
// water.vert.glsl moves the wave mesh by it, and breaker.vert.glsl the breaker's own.
//
// The waves have no sea floor of their own. They read the real one from two pictures (sea-floor-pictures.ts): how
// long each swell takes to arrive at a spot, and how long ago it first crossed water of four depths on its way
// there. A crest lies wherever a swell's arrival time and the clock agree, so crests slow over the reef and bend
// round shallows. Each wave has its own size (sets, and peaks along its crest). It grows and draws together as the
// water shallows and breaks where it is 0.78 of the depth high, so a big wave breaks further out than a small one,
// and the break runs along a crest wherever the floor is uneven or the crest comes in at a slant. Its breaking then
// runs on seconds: it steepens and stands up, its lip falls for as long as gravity takes, lands, and the wave runs in
// as white water. A wave that meets a sudden shallow throws a lip; one that shoals gently crumbles.
//
// There are two swells: the groundswell, from storms far off, which is what breaks on the reef, and the windswell,
// raised by the wind that blows here. How big each is now is uSwellStrengths (sea-state.ts).
//
// The beach is still a formula (shore.glsl): the swash and its run-up, and the fade up the sand.
//
// wave-model.ts is the program's copy of waveF, for all that must know where the water is. All that the two do with
// sizes, timing and shape is written once, in wave-timing/, which both use; what is written twice is only how those
// functions are put together, and a test (tests/wave-mirror.spec.ts) draws this one's wave heights and compares them
// with the program's.
//
// Needs from outside:
//   uDebugMode    a uniform, declared by the includer: 1 switches the waves off, 2 the breaker's shapes; -1 to -5 hold
//                 every wave at one of them, from soft to heavy
//   SEA_PICTURE_SPAN, OPEN_SEA_SPEED   defines: the pictures' span in metres, and a swell's speed in the open sea
//   WAVE_MESH_FADES_FROM, WAVE_MESH_ENDS   defines: where the wave mesh ends, in metres along the reef, and where
//                 the swell begins to fade towards that
//   SWELLS        a define: one SWELL(...) for each swell, with its numbers (sea-defines.ts)
//   CHOP_...      defines: the trains of the wind's chop, four numbers in each (chop.ts)
//   WIND_BLOWS    a define: the way the wind blows, of unit length
//   shoreH, islandR and openSea, from island-shape/shore.glsl (included here)
// Gives the includer waveF.
//
// RULES (docs/DEVICE_NOTES.md): no out or inout parameters, no loops, no arrays, branch-free maths, guarded pow and
// divisions. The swells are written out one after another by SWELLS, never looped over.
#include "../world/island-shape/shore"
#include "wave-timing/timing"
#include "wave-timing/wave-shape"
#include "../shaders/shared/turns"

// The sea floor as the waves know it (sea-floor-pictures.ts). uSeaFloor: (the main swell's delay, the second
// swell's, the depth, how well the breaker's own mesh can follow the main swell's crest there, 0 to 1: a wave throws a
// lip only where it can, for the lip overhangs, and only that mesh can draw it). uBreakTimes: the seconds since the main swell crossed each of timing.glsl's four depths.
uniform sampler2D uSeaFloor;
uniform sampler2D uBreakTimes;

// How big the groundswell and the windswell are now, as shares of their usual size.
uniform vec2 uSwellStrengths;

// How much water lies behind the surface of a wave, level with it, where the wave's shape is not known: for the
// colouring, which lets the light through a wave's thin top (water-colour/looking-through.glsl). A wave is thinner the nearer its
// top, and the water stands higher there. So, roughly: so many metres where the water stands at the still sea's
// level, less by so many for each metre it stands above that, and never less than a sheet. (At the still sea's
// level it must be more than any thickness the light comes through - LIGHT_COMES_THROUGH there - or
// the flat sea would glow.)
const float WATER_BEHIND_AT_REST = 3.6;
const float WATER_BEHIND_THINS = 2.4;
float waterBehindWave(float aboveStillSea) {
  return max(WATER_BEHIND_AT_REST - WATER_BEHIND_THINS * max(aboveStillSea, 0.0), 0.3);
}

// How far off the beach a point is where the shore, as the swash feels it, is so high (wave-timing/wave-shape.glsl).
float offBeachOf(float shoreHeight) {
  return offBeachWhereDeep(-shoreHeight);
}

// What waveOfTrain is asked for (`part`). The sea's own shader asks for the surface; the breaker's mesh also asks how
// the wave's breaking stands, on the reef or, a second time, on the shore.
const float THE_SURFACE = 0.0;
const float THE_BREAKING = 1.0;
const float THE_SHORE_BREAKING = 2.0;

// A wave a hand high makes this share of the foam that one of half a metre and more does.
const float LOW_WAVE_FOAMS = 0.56;

// The small wave that breaks on the sand is white so much less far behind its crest: as far, it drew a white carpet after it.
const float SHORE_WAVE_LEAVES = 0.15;

// The foam on a wave begins and ends over so many metres at the least: the sea's mesh knows it at its corners only,
// whose rows lie 1.1 m apart. A sharper edge stood still between two rows and then leapt to the next, and the white
// crest of a small wave, narrower than that, came and went as it passed over them.
const float FOAM_EDGE_AT_LEAST = 1.8;

// Two numbers in one, for a function here may hand back four at the most (for the phone's sake) and more is asked of a
// wave: a share, 0 to 1, in steps too fine to see, and some metres, from nought to short of `span`.
const float SHARE_STEPS = 250.0;
float shareWithMetres(float share, float metres, float span) {
  return floor(clamp(share, 0.0, 1.0) * SHARE_STEPS + 0.5) * span + clamp(metres, 0.005 * span, 0.995 * span);
}
float shareIn(float both, float span) {
  return floor(both / span) / SHARE_STEPS;
}
float metresIn(float both, float span) {
  return mod(both, span);
}
// And a third with them, a share in fewer steps: how far a wave has turned to white water.
const float TURNED_STEPS = 15.0;
const float TURNED_COUNTS = SHARE_STEPS + 1.0;
float withTurned(float both, float turnedWhite, float span) {
  return both + floor(clamp(turnedWhite, 0.0, 1.0) * TURNED_STEPS + 0.5) * TURNED_COUNTS * span;
}
float turnedIn(float three, float span) {
  return floor(three / (TURNED_COUNTS * span)) / TURNED_STEPS;
}
float shareOfThreeIn(float three, float span) {
  return mod(floor(three / span), TURNED_COUNTS) / SHARE_STEPS;
}
// Both swells' wave heights, with how far the main swell's wave has turned white and the foam being made: four in one,
// each in steps by a power of two, so that not one is lost on the way.
const float HEIGHT_STEPS = 128.0;
const float WHITE_STEPS = 16.0;
const float FOAM_STEPS = 64.0;
float stepsOf(float share, float steps) {
  return floor(clamp(share, 0.0, 1.0) * (steps - 1.0) + 0.5);
}
float ofBothWaves(vec2 heights, float turnedWhite, float foam) {
  return stepsOf(heights.x, HEIGHT_STEPS) + HEIGHT_STEPS * (stepsOf(heights.y, HEIGHT_STEPS)
    + HEIGHT_STEPS * (stepsOf(turnedWhite, WHITE_STEPS) + WHITE_STEPS * stepsOf(foam, FOAM_STEPS)));
}
// No wave stands as high as this, in metres; and a point is told how far behind a wave's crest it lies up to half of
// this, and up to half ahead.
const float NO_WAVE_SO_HIGH = 4.0;
const float ROUND_THE_CREST = 24.0;
// (the heights of the main swell's wave and of the other's, in metres)
vec2 heightsOfBoth(float both) {
  return mod(vec2(both, floor(both / HEIGHT_STEPS)), HEIGHT_STEPS) * (NO_WAVE_SO_HIGH / (HEIGHT_STEPS - 1.0));
}
float mainTurnedWhite(float both) {
  return mod(floor(both / (HEIGHT_STEPS * HEIGHT_STEPS)), WHITE_STEPS) / (WHITE_STEPS - 1.0);
}
float foamBeingMade(float both) {
  return floor(both / (HEIGHT_STEPS * HEIGHT_STEPS * WHITE_STEPS)) / (FOAM_STEPS - 1.0);
}

// A broken wave is told of as a bore: how white it is, 0 to 1, with how many metres behind its crest the point lies,
// negative ahead. Each swell has its own: told of one alone, whichever was the whiter, a triangle between two waves had
// one's metres at this corner and the other's at that, passed a crest that was not there, and was a sharp white shard.
// It is white within so many metres of its crest only: from one crest of a swell to its next the metres leap as well.
const vec2 BORE_TOLD_WITHIN = vec2(2.8, 4.5);
// It is this white as it breaks, and goes on to its full white between these (seconds since it broke): its white water
// spreads by it.
const float BORE_WHITE_AT_FIRST = 0.12;
const vec2 BORE_WHITENS_IN = vec2(0.0, 2.8);
float boreIsWhite(float bore) {
  return shareIn(bore, ROUND_THE_CREST);
}
float behindBoresCrest(float bore) {
  return metresIn(bore, ROUND_THE_CREST) - 0.5 * ROUND_THE_CREST;
}
// Where a point lies by the crest of a bore, square to that crest, which comes in aslant: (metres behind
// it; metres along the reef from the point to the crest's nearest place). From how far behind the crest the point is told
// to be, and two places `apart` metres from it along two axes square to each other; `along` is the way along the reef on
// those axes. (What is told is measured by the wave's own speed, and is drawn out where the reef turns the crest.)
vec2 squareToCrest(float behindCrest, vec2 behindAtThose, float apart, vec2 along) {
  vec2 rises = (behindAtThose - behindCrest) / apart;
  float steepness = clamp(length(rises), 0.5, 3.0);
  float alongReef = clamp(dot(rises, along) / steepness, -1.0, 1.0);
  return vec2(1.0, -alongReef) * behindCrest / steepness;
}

// As one sees it from before it, a wave has turned to white water between these stages of its breaking.
const vec2 TURNS_WHITE_IN = vec2(1.0, 1.5);

// The white that rolls down a soft wave's face is at its foot between these stages.
const vec2 ROLLER_IS_DOWN = vec2(1.9, 2.9);

// The one heaviness the debug panel holds every wave at (uDebugMode).
float heavinessHeld() {
  return clamp((-uDebugMode - 1.0) / 4.0, 0.0, 1.0);
}

// One swell at one spot. Returns, as `part` asks:
//   THE_SURFACE     (height; foam being made, 0..1, with the wave's height and how far it has turned white; how high the wave itself stands here over
//                   its trough; how white its bore is, with the metres behind its crest and half ROUND_THE_CREST more)
//   THE_BREAKING    (the stage of its breaking at its crest; how far the breaker's own mesh may shape it, 0 to 1; the
//                   wave's height, from trough to crest; how heavy it breaks, 0 to 1: timing.glsl)
//   THE_SHORE_BREAKING   (the same of its second breaking, on the sand)
//   turns          its crests gone by here, whole and part: a crest is due at a whole number and a half
//   fullSize       its size here, before sets
//   period, variety, canPlunge   the swell's own numbers (see SWELL)
//   followed       how well the breaker's own mesh can follow its crest here, 0 to 1
//   th             the direction from the atoll's centre
//   depth          the sea floor's depth here
//   depthForWhite  the depth white water feels here (depthForWhiteAt)
//   sinceCrossings the breaks picture here
//   site           what every swell meets here (see siteAt)
vec4 waveOfTrain(
  float turns,
  float fullSize,
  float period,
  float variety,
  float canPlunge,
  float followed,
  float th,
  float depth,
  float depthForWhite,
  vec4 sinceCrossings,
  vec4 site,
  float part
) {
  float speed = site.x;
  float depthAtBeach = site.y;
  float gate = site.z;
  float foamAtWaterline = site.w;

  // This wave's own size, and the usual size of the swell's waves about now, which sets how far the water draws
  // down between crests.
  float waveSize = sizeOfWave(fullSize, th, turns, variety);
  float usualSize = usualSizeOfWave(fullSize, turns, variety);

  // Where this point is on the wave, in seconds and in metres: ahead of the crest (negative) or behind it.
  float sinceCrest = secondsSinceCrest(turns, period, th, variety);
  float fromCrest = sinceCrest * speed;
  float wavelength = period * speed;

  // How far its breaking has gone: from the seconds since this wave broke on its way to this spot (negative: still
  // to go), which the picture's four depths give.
  float breakingDepth = breakingDepthOf(waveSize);
  float breakerHeight = breakerHeightOf(breakingDepth);
  float brokeAgo = crestSinceBreaking(
    sinceCrossing(sinceCrossings.x, sinceCrossings.y, sinceCrossings.z, sinceCrossings.w, breakingDepth), sinceCrest)
    - crumblesLate(th, floor(turns), canPlunge);
  float crestStage = stageOf(brokeAgo, lipFallSeconds(breakerHeight));
  float steepening = steepeningAt(crestStage);
  float broken = brokenAt(crestStage);

  // How high it is: grown by the shallowing water, then fallen in to white water; and at the beach, where what is
  // left of it stands up again, no higher than the water can carry.
  float runsInHigh = whiteWaterHeight(breakerHeight, brokeAgo);
  float shoreBreaker = shoreBreakerHeight(runsInHigh, canPlunge);
  float whiteHeight = shoreWaveHeight(runsInHigh, shoreBreaker, depthAtBeach);
  float height = mix(shoaledHeight(waveSize, depth, breakerHeight), whiteHeight, broken) * gate;
  // (White by the reef's breaking while it stands high for its water as it crossed the flat; then by the shore's.)
  float shoreBrokeAgo = crestSinceBreaking(
    sinceShoreBreaking(shoreBreakingDepth(shoreBreaker), depthAtBeach, speed), sinceCrest) - shoreBreaksLate(th, floor(turns), canPlunge);
  float shoreStage = shoreStageOf(shoreBrokeAgo, lipFallSeconds(shoreBreaker));
  float whiteWater = max(
    whiteWaterAt(broken, runsInHigh * gate, min(depthForWhite, depthAtBeach)) * reefsWhiteLeft(shoreStage, canPlunge),
    broken * shoreWaveIsWhite(shoreStage, canPlunge));

  // The same for the swell's usual wave, by its breaking at this very point: it changes evenly from wave to wave.
  float usualBreakingDepth = breakingDepthOf(usualSize);
  float usualBreakerHeight = breakerHeightOf(usualBreakingDepth);
  float usualBrokeAgo =
    sinceCrossing(sinceCrossings.x, sinceCrossings.y, sinceCrossings.z, sinceCrossings.w, usualBreakingDepth);
  float usualBroken = brokenAt(stageOf(usualBrokeAgo, lipFallSeconds(usualBreakerHeight)));
  float usualWhiteHeight = min(whiteWaterHeight(usualBreakerHeight, usualBrokeAgo), highestCarried(depthAtBeach));
  float usualHeight = mix(shoaledHeight(usualSize, depth, usualBreakerHeight), usualWhiteHeight, usualBroken) * gate;

  // Its shape.
  float halfLength = crestHalfLength(height, depth, wavelength);
  float steepened = mix(steepening, steepeningAt(shoreStage), broken);
  float frontLength = frontLengthOf(halfLength, height, steepened, whiteWater);
  float backLength = backLengthOf(halfLength, height, steepened, whiteWater);
  float reaches = reachOfWave(turns);
  float stands = height * waveShape(fromCrest, frontLength, backLength) * reaches;
  float surface = stands
    - troughUnder(usualHeight, crestHalfLength(usualHeight, depth, wavelength), wavelength)
    - suckedDown(fromCrest, height, frontLength, steepened * (1.0 - whiteWater)) * reaches;

  // How heavy it breaks, and whether it is the breaker's own mesh that draws it so.
  float shoalsIn =
    shoalingSeconds(sinceCrossings.x, sinceCrossings.y, sinceCrossings.z, sinceCrossings.w, breakingDepth);
  float heaviness = uDebugMode < -0.5 ? heavinessHeld()
    : heavinessOf(surfSimilarity(shoalsIn, breakingDepth, breakerHeight, period), breakerHeight, th, floor(turns), variety);
  float shallowEnough = shallowEnoughFor(breakingDepth, depth);
  float mayBeShaped = canPlunge * gate * (abs(uDebugMode - 2.0) < 0.5 ? 0.0 : 1.0);
  float isShaped = mayBeShaped * followed * shallowEnough;
  float plunging = smoothstep(0.5, 1.0, fallsClear(heaviness)) * isShaped;
  // (where its white goes down its own face, the water ahead stays clear until it is down)
  float isDown = mix(1.0, smoothstep(ROLLER_IS_DOWN.x, ROLLER_IS_DOWN.y, crestStage), isShaped * (1.0 - fallsClear(heaviness)));

  // The foam being made just here: on the front of white water and a little behind it; where a crest spills, from its
  // top down its front, but for a wave the breaker's mesh shapes, whose white is the mesh's to draw; and where a lip lands. (What lies on the water after is the foam picture's: foam-picture.ts.)
  float breaksOnShore = broken * steepeningAt(shoreStage);
  float edgeOver = 0.5 * max(frontLength, FOAM_EDGE_AT_LEAST);
  float onItsFront = smoothstep(-1.9 * frontLength - edgeOver, -1.9 * frontLength + edgeOver, fromCrest)
    * (1.0 - smoothstep(0.5 * height, 0.8 + 3.0 * height * mix(1.0, SHORE_WAVE_LEAVES, breaksOnShore), fromCrest)) * mix(isDown, 1.0, smoothstep(-0.3, 0.2, fromCrest));
  float spills = smoothstep(-0.4, 0.8, crestStage);
  float crestFrontOver = 0.5 * max(0.8 * frontLength * spills + 0.05, FOAM_EDGE_AT_LEAST);
  float crestBackOver = 0.5 * max(0.3 + 0.9 * height, FOAM_EDGE_AT_LEAST);
  float fromCrestFront = fromCrest + 1.2 * frontLength * spills + 0.03;
  float fromCrestBack = fromCrest - 0.15 - 0.55 * height;
  float onItsCrest = smoothstep(-crestFrontOver, crestFrontOver, fromCrestFront)
    * (1.0 - smoothstep(-crestBackOver, crestBackOver, fromCrestBack)) * spills * shallowEnough * (1.0 - isShaped);
  float fromLanding = (fromCrest + 0.7 * height) / max(0.8 * height, 0.1);
  float landing = plunging * smoothstep(0.85, 1.05, crestStage) * (1.0 - smoothstep(1.8, 2.6, crestStage))
    * exp(-fromLanding * fromLanding);
  // (a low wave beats less air into the water, and what it leaves lies open: as thick, it was a white sheet)
  float beatsIn = mix(LOW_WAVE_FOAMS, 1.0, smoothstep(0.22, 0.50, height));
  float foam = max(max(whiteWater * onItsFront, onItsCrest * (1.0 - broken)), landing)
    * smoothstep(0.05, 0.30, height) * foamAtWaterline * beatsIn;

  // (white until it is hardly a wave: the last of it ran up the beach with a bare blue front)
  float whiteAsBore = whiteWater * smoothstep(0.04, 0.22, height) * foamAtWaterline
    * mix(BORE_WHITE_AT_FIRST, 1.0, smoothstep(BORE_WHITENS_IN.x, BORE_WHITENS_IN.y, brokeAgo))
    * (1.0 - smoothstep(BORE_TOLD_WITHIN.x, BORE_TOLD_WITHIN.y, abs(fromCrest)));
  // (Not over deep water. A wave that broke at the corner of a reef is let down over the passage beside it, and its white,
  // the shade before that and its likeness in the water went on without it: a white tape on the blue.)
  // (Nor once its white has died down to plain swell, over the flat: the shade ran on before it there, a thin dark line on
  // pale sand.)
  float turnedWhite = smoothstep(TURNS_WHITE_IN.x, TURNS_WHITE_IN.y, crestStage) * shallowEnough
    * (1.0 - broken + whiteWater);
  vec4 theSurface = vec4(surface, withTurned(shareWithMetres(foam, height, NO_WAVE_SO_HIGH), turnedWhite, NO_WAVE_SO_HIGH), stands,
    shareWithMetres(whiteAsBore, fromCrest + 0.5 * ROUND_THE_CREST, ROUND_THE_CREST));
  vec4 theBreaking = vec4(crestStage, isShaped, height, heaviness);
  float shoreHeaviness = uDebugMode < -0.5 ? heavinessHeld() : shoreHeavinessOf(th, floor(turns), variety);
  vec4 theShoreBreaking = vec4(shoreStage, mayBeShaped * broken, height, shoreHeaviness);
  // (chosen by arithmetic, not by branching: docs/DEVICE_NOTES.md)
  return mix(mix(theSurface, theBreaking, step(0.5, part)), theShoreBreaking, step(1.5, part));
}

// How much of the swell reaches a spot: it dies away over the last of the wave mesh, far out at sea
// (WAVE_MESH_FADES_FROM to WAVE_MESH_ENDS along the reef); none of it enters the inlet through the sandbar; and
// uDebugMode 1 switches it off. (How much of each swell comes round to this side of the atoll is swellComesRound's.)
float swellReaching(float th, float offBeach) {
  float towardsMeshEdge = 1.0 - smoothstep(WAVE_MESH_FADES_FROM, WAVE_MESH_ENDS, alongReef(offBeach, th));
  float switchedOn = abs(uDebugMode - 1.0) < 0.5 ? 0.0 : 1.0;
  return towardsMeshEdge * openSeaAt(th, offBeach) * switchedOn;
}
// And how much of a swell that travels `towards` comes round to the side of the atoll in this direction.
float swellComesRound(float th, vec2 towards) {
  return comesRoundTo(-dot(vec2(cos(th), sin(th)), towards));
}

// The depth that white water feels at p, where the sea floor lies `depth` deep (wave-shape.glsl).
float depthForWhiteAt(vec2 p, float depth) {
  vec2 furtherOut = p + p / max(length(p), 1e-3) * whiteRunsOn();
  return depthWhiteFeels(depth, texture2D(uSeaFloor, furtherOut / SEA_PICTURE_SPAN + 0.5).z);
}

// What every swell meets at a spot: (its speed in metres a second; the depth on the beach, as the swash feels it; a
// gate that is 1 in the water and fades to nothing up the beach; the foam's fade at the waterline).
vec4 siteAt(float depth, float shoreHeight, float offBeach) {
  return vec4(swellSpeed(depth), clamp(-shoreHeight, 0.12, 6.0), smoothstep(-1.5, 0.3, offBeach),
    smoothstep(-0.4, 0.9, offBeach));
}

// The swash lifts the water off the beach by this share of its own height, within so many metres of the sand.
const float SWASH_LIFTS = 0.2;
const float SWASH_LIFTS_WITHIN = 7.0;

// Where the crests of the two swells cross they stand up higher: by this much for each metre and metre of theirs.
const float CROSSING_STANDS = 0.3;

// What the waves at p go by that is the shore's, and changes slowly from place to place: (the ground's height, as the
// swash feels it (shore.glsl); how far off the beach p so lies; how much of the swell reaches it; the depth white water
// feels there). `th` is the direction from the atoll's centre.
vec4 shoreRoundAbout(vec2 p, float th) {
  float ground = shoreH(p.x, p.y);
  float offBeach = offBeachOf(ground);
  float depth = texture2D(uSeaFloor, p / SEA_PICTURE_SPAN + 0.5).z;
  return vec4(ground, offBeach, swellReaching(th, offBeach), depthForWhiteAt(p, depth));
}
// The same a little way off, `outBy` metres further out: only the beach's slope is counted.
vec4 shoreFurtherOut(vec4 shore, float outBy) {
  float beachRises = -2.0 * BEACH_CURVE_DEPTH / BEACH_CURVE_LENGTH * (1.0 + shore.y / BEACH_CURVE_LENGTH);
  return shore + vec4(beachRises * outBy, outBy, 0.0, 0.0);
}
// And at the waterline in that direction, which the swash goes by: (where it is; the two swells' delays there).
vec4 waterlineAt(float th) {
  vec2 waterline = vec2(cos(th), sin(th)) * islandR(th);
  return vec4(waterline, texture2D(uSeaFloor, waterline / SEA_PICTURE_SPAN + 0.5).xy);
}

// The swash in the direction th, where so much of the swells reaches: (how high a sheet is running up the beach; how high
// the sea's edge stands under it), in metres above the still sea.
#define SWELL(NAME, DELAY, TOWARDS, PERIOD, SIZE, VARIETY, CAN_PLUNGE, RUN_UP) fullReach = RUN_UP * SIZE * uSwellStrengths.DELAY * swellStrength * swellComesRound(th, TOWARDS) * alongShoreSwing(th, t, VARIETY); turns = (t - dot(waterline.xy, TOWARDS) / OPEN_SEA_SPEED - delays.DELAY) / PERIOD; runUp = max(runUp, runUpOf(fullReach, th, turns, PERIOD, VARIETY)); edge += edgeBetweenSheets(fullReach, turns, PERIOD, VARIETY);
vec2 swashIn(float th, float t, float swellStrength) {
  vec4 waterline = waterlineAt(th);
  vec2 delays = waterline.zw;
  float runUp = 0.0;
  float edge = 0.0;
  float fullReach;
  float turns;
  SWELLS
  return vec2(runUp, edge);
}
#undef SWELL

// One swell's part in the sea surface: its size here, and the wave itself (kept in the variable NAME).
// SWELLS, a define written by sea-defines.ts from the sea's config, is one of these for each swell. DELAY is the
// channel of the floor picture that holds the swell's delay (x or y), and of uSwellStrengths that says how big it is
// now; TOWARDS the way it travels. A crest is where the clock and the swell's arrival agree: there `turns` is a whole
// number and a half.
// It is made of waveByShore's local names, so it belongs inside that and nowhere else. (The swash asks the swells for
// something else, and has a SWELL of its own above.)
#define SWELL(NAME, DELAY, TOWARDS, PERIOD, SIZE, VARIETY, CAN_PLUNGE, RUN_UP) fullSize = SIZE * uSwellStrengths.DELAY * swellStrength * swellComesRound(th, TOWARDS) * alongShoreSwing(th, t, VARIETY); turns = (t - dot(p, TOWARDS) / OPEN_SEA_SPEED - seaFloor.DELAY) / PERIOD + 0.5; vec4 NAME = waveOfTrain(turns, fullSize, PERIOD, VARIETY, CAN_PLUNGE, seaFloor.w, th, depth, depthForWhite, sinceCrossings, site, THE_SURFACE);

// The swells' surface at p (x, z) at time t: (height above still water; ofBothWaves; the main swell's bore; the other
// swell's bore).
// It takes the shore from shoreRoundAbout and the swash from swashIn: whoever asks at places a hand apart, for the
// surface's slope, works those out once. The wind's chop comes on top of it: chopAt.
vec4 waveByShore(vec2 p, float t, float th, vec4 shore, vec2 swash) {
  float ground = shore.x;
  float offBeach = shore.y;
  float swellStrength = shore.z;
  float depthForWhite = shore.w;
  vec4 seaFloor = texture2D(uSeaFloor, p / SEA_PICTURE_SPAN + 0.5);
  vec4 sinceCrossings = texture2D(uBreakTimes, p / SEA_PICTURE_SPAN + 0.5);
  float depth = seaFloor.z;
  vec4 site = siteAt(depth, ground, offBeach);

  // The swells: SWELLS sets swell0 and swell1.
  float fullSize;
  float turns;
  SWELLS

  float height = swell0.x + swell1.x + CROSSING_STANDS * swell0.z * swell1.z;
  float foam = max(shareOfThreeIn(swell0.y, NO_WAVE_SO_HIGH), shareOfThreeIn(swell1.y, NO_WAVE_SO_HIGH));

  // The swash lifts the water near the beach. (The sheet it sends up the sand is the sand's own shader's to draw,
  // src/world/swash-on-sand.glsl: thinner than a hand, it cannot be a mesh over ground drawn as triangles.)
  height += (SWASH_LIFTS * swash.x + swash.y) * (1.0 - smoothstep(0.0, SWASH_LIFTS_WITHIN, offBeach));
  vec2 heights = vec2(metresIn(swell0.y, NO_WAVE_SO_HIGH), metresIn(swell1.y, NO_WAVE_SO_HIGH)) / NO_WAVE_SO_HIGH;
  return vec4(height, ofBothWaves(heights, turnedIn(swell0.y, NO_WAVE_SO_HIGH), foam), swell0.w, swell1.w);
}
// The swells alone, at one place.
vec4 swellsF(vec2 p, float t) {
  float th = atan(p.y, p.x);
  vec4 shore = shoreRoundAbout(p, th);
  return waveByShore(p, t, th, shore, swashIn(th, t, shore.z));
}

// ---- The chop ----

// The waves the wind raises here, too short for the swells' model and too long for the ripples' picture: eight trains of
// them, each of its own length and going its own way about the wind's (seaConfig.chop), that run through each other. Where
// their crests meet they heap up, where their troughs do there is a hole, and no two places are alike. How high each stands
// now, in metres above and below the still sea, goes by the wind (chop.ts): the four long ones, and the four short.
uniform vec4 uChopLong;
uniform vec4 uChopShort;

// (its height; how it rises to the metre along x, and along z), of trains that stand so high
vec3 chopOf(vec2 p, float t, vec4 longOnes, vec4 shortOnes) {
  vec2 bent = p + CHOP_BENT_BY * sin(p.yx * CHOP_BENDS + CHOP_BENDS_FROM);
  vec4 onLong = bent.x * CHOP_LONG_X + bent.y * CHOP_LONG_Z - t * CHOP_LONG_PACE;
  vec4 onShort = bent.x * CHOP_SHORT_X + bent.y * CHOP_SHORT_Z - t * CHOP_SHORT_PACE;
  vec4 longCos = cos(onLong);
  vec4 shortCos = cos(onShort);
  vec4 longSin = sin(onLong);
  vec4 shortSin = sin(onShort);
  // (twice as many turns: what makes a crest narrow, and what makes it lean)
  vec4 longTwice = 2.0 * longCos * longCos - 1.0;
  vec4 shortTwice = 2.0 * shortCos * shortCos - 1.0;
  vec4 longFalls = longOnes * (longSin * (1.0 + 4.0 * CHOP_PEAKED * longCos) - 2.0 * CHOP_LEANS * longTwice);
  vec4 shortFalls = shortOnes * (shortSin * (1.0 + 4.0 * CHOP_PEAKED * shortCos) - 2.0 * CHOP_LEANS * shortTwice);
  float height = dot(longOnes, longCos + CHOP_PEAKED * longTwice + 2.0 * CHOP_LEANS * longSin * longCos)
    + dot(shortOnes, shortCos + CHOP_PEAKED * shortTwice + 2.0 * CHOP_LEANS * shortSin * shortCos);
  // Where crests meet the water heaps up higher and steeper than the sum of them, and where troughs meet it lies the flatter.
  float inTypicalHeights = height / sqrt(0.5 * (dot(longOnes, longOnes) + dot(shortOnes, shortOnes)) + 1e-4);
  float heapsUp = CHOP_HEAPS_UP * clamp(inTypicalHeights, -CHOP_HEAPS_WITHIN, CHOP_HEAPS_WITHIN);
  return vec3(height * (1.0 + heapsUp), -(1.0 + 2.0 * heapsUp) * vec2(
    dot(longFalls, CHOP_LONG_X) + dot(shortFalls, CHOP_SHORT_X), dot(longFalls, CHOP_LONG_Z) + dot(shortFalls, CHOP_SHORT_Z)));
}

// How high it typically stands above the still sea or below it, where so much of each train's height stands.
float chopsTypicalHeight(vec4 ofLong, vec4 ofShort) {
  vec4 longOnes = uChopLong * ofLong;
  vec4 shortOnes = uChopShort * ofShort;
  return sqrt(0.5 * (dot(longOnes, longOnes) + dot(shortOnes, shortOnes)) + 1e-4);
}

// The chop at p at time t, of which so much of each train's height stands there. swell: how high the swell stands. away: how
// far from the eye, in metres: a mesh is the coarser the further off it is, and each train is let go before the corners are
// too far apart to show it.
vec3 chopWhere(vec2 p, float t, float swell, float offBeach, vec4 ofLong, vec4 ofShort, float away) {
  float depth = texture2D(uSeaFloor, p / SEA_PICTURE_SPAN + 0.5).z;
  float switchedOn = abs(uDebugMode - 1.0) < 0.5 ? 0.0 : 1.0;
  vec4 longOnes = uChopLong * ofLong * (1.0 - smoothstep(0.6 * CHOP_LONG_SHOWN_WITHIN, CHOP_LONG_SHOWN_WITHIN, vec4(away)));
  vec4 shortOnes = uChopShort * ofShort * (1.0 - smoothstep(0.6 * CHOP_SHORT_SHOWN_WITHIN, CHOP_SHORT_SHOWN_WITHIN, vec4(away)));
  vec3 chop = chopStandsAt(depth, offBeach) * switchedOn * chopOf(p, t, longOnes, shortOnes);
  // (Its trough never takes more than so much of the water that the swell has left there. In a high wind the two went down
  // through the reef's crest together, and bare ground stood out of the sea in a shard.)
  float takes = CHOP_TROUGHS_TAKE * max(depth + swell, 0.05);
  float holdsBack = exp(min(chop.x, 0.0) / takes);
  return vec3(max(chop.x, 0.0) - takes * (1.0 - holdsBack), chop.yz * holdsBack);
}

// On the ocean's side of the land: the less of it the better the reef shelters the place. shore: shoreRoundAbout's.
vec3 chopAt(vec2 p, float t, float swell, float th, vec4 shore, float away) {
  float open = chopIsOpen(alongReef(shore.y, th));
  return chopWhere(p, t, swell, shore.y, mix(CHOP_LONG_SHELTERED, vec4(1.0), open), mix(CHOP_SHORT_SHELTERED, vec4(1.0), open), away);
}

// The lagoon has a chop too, where no swell comes (timing.glsl, "The lagoon"): the same trains, but of a wind that has had a
// lagoon's width to raise them in, so mostly the short ones; and round the inlet what comes in from the reef flat. Where the
// ocean's mesh ends it is chopAt's, to the last digit. offBeach: lagoonOffBeach's.
float lagoonOffBeach(vec2 p, float th) {
  return offBeachInLagoon(offBeachOf(shoreH(p.x, p.y)), metresInLagoon(islandR(th), length(p)));
}
// (Its height and its slope, and how high it stands in typical heights: of the lagoon's own chop, but at the inlet of the open
// sea's, by which the ocean's meshes go.)
vec4 chopInLagoon(vec2 p, float t, float th, float offBeach, float away) {
  float closedIn = lagoonIsClosedIn(distance(p, LAGOON_INLET), metresInLagoon(islandR(th), length(p)));
  float raised = lagoonsWindHasRaised(dot(p, WIND_BLOWS));
  vec4 ofLong = mix(CHOP_LONG_SHELTERED, CHOP_LONG_IN_LAGOON * raised, closedIn);
  vec4 ofShort = mix(CHOP_SHORT_SHELTERED, CHOP_SHORT_IN_LAGOON * raised, closedIn);
  vec3 chop = chopWhere(p, t, 0.0, offBeach, ofLong, ofShort, away);
  return vec4(chop, chop.x / mix(chopsTypicalHeight(vec4(1.0), vec4(1.0)), chopsTypicalHeight(ofLong, ofShort), closedIn));
}

// How much of it lies on a breaking wave, `ahead` metres before its crest, that stands so far up as a breaker: its face is
// drawn up smooth out of the sea.
const float CHOP_LESS_ON_BREAKER = 0.6;
const float BREAKER_REACHES = 8.0;
float chopOnBreaker(float ahead, float stoodUp) {
  return 1.0 - CHOP_LESS_ON_BREAKER * stoodUp * exp(-ahead * ahead / (BREAKER_REACHES * BREAKER_REACHES));
}

// The whole of the sea's surface at one place, as the program has it (wave-model.ts): on the ocean's side of the land, and
// in the lagoon.
vec4 waveF(vec2 p, float t) {
  float th = atan(p.y, p.x);
  vec4 swells = swellsF(p, t);
  vec4 ocean = swells + vec4(chopAt(p, t, swells.x, th, shoreRoundAbout(p, th), 0.0).x, 0.0, 0.0, 0.0);
  vec4 lagoon = vec4(chopInLagoon(p, t, th, lagoonOffBeach(p, th), 0.0).x, 0.0, 0.0, 0.0);
  return mix(ocean, lagoon, step(1e-4, metresInLagoon(islandR(th), length(p))));
}
