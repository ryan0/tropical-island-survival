// The height of the ocean's reef, zone by zone (docs/REEF.md says what a real reef has in each, and where these sizes come
// from). Depths are below the still sea, which is the sea at mid-tide: a tide of half a metre either way is planned for, so
// the highest of the reef is just awash at low water.
#include "reef-patterns"
#include "reef-zones"
#include "reef-grooves"
#include "storm-notches"
#include "reef-pass"

// The shallows are sand under SHALLOWS_DEPTH of water, to wade in.
const float SHALLOWS_DEPTH = 0.95;
// The gardens lie about GARDENS_DEPTH down and rise and fall GARDENS_RELIEF either way: pools, and mounds that nearly reach
// the surface. Here and there their floor falls away into a basin some fifty metres across, BASIN_DEPTH deeper and evener:
// deep water behind the crest, out of the open sea, to dive in.
const float GARDENS_DEPTH = 2.7;
const float GARDENS_RELIEF = 1.9;
const float BASIN_DEPTH = 2.8;
// The crest. Where the sea beats on it, it is a ridge. Where the reef bulges towards the sea the ridge is high:
// its top RIDGE_TOP down, and behind it a bare flat BEHIND_RIDGE down. Where the reef curves away it is a low
// arch, ARCH_TOP down, with the gardens close behind it, BEHIND_ARCH down. Where little sea reaches it (the west)
// it is flat rock CREST_DEPTH down.
const float RIDGE_TOP = 0.4;
const float BEHIND_RIDGE = 1.5;
const float ARCH_TOP = 0.55;
const float BEHIND_ARCH = 0.8;
const float CREST_DEPTH = 0.65;
// The fore reef. First its spurs, whose tops slope evenly from SPURS_BEGIN_DEPTH at the crest's edge to
// SPURS_END_DEPTH at SPURS_END along the reef, 1 in 10: the swell stands up and breaks on them, the usual wave
// within a few metres of the crest's edge and the biggest some ten metres out.
const float SPURS_BEGIN_DEPTH = 0.75;
const float SPURS_END_DEPTH = 4.6;
// The grooves between them lie GROOVE_DEEP_AT_EDGE below the spurs at the crest's edge and GROOVE_DEEP_AT_END at their outer
// end, deeper still on the flanks.
const float GROOVE_DEEP_AT_EDGE = 1.3;
const float GROOVE_DEEP_AT_END = 2.6;
// The spurs end in a step down to a terrace, which slopes from TERRACE_DEPTH to FORE_REEF_FOOT; big coral heads stand on it
// here and there, up to TERRACE_HEAD_HEIGHT high.
const float TERRACE_DEPTH = 7.0;
const float FORE_REEF_FOOT = 11.5;
const float TERRACE_HEAD_HEIGHT = 1.5;
// The floor of a storm notch is NOTCH_DEPTH_AT_HEAD down at its head and slopes out to the terrace.
const float NOTCH_DEPTH_AT_HEAD = 3.0;
// Water comes in over the reef on the side the swell breaks on, and leaves on the sheltered side, the north. So the north is
// the reef's open side: there the crest is no wall but a sill LEE_SILL_DEPTH down, with patches of reef still standing on
// it. Outside the sill there are no spurs and no terrace: the reef falls to the sea floor in one wall, within
// LEE_WALL_WIDTH along the reef: rounded masses stand out of it, and it has ledges on the way down.
const float LEE_SILL_DEPTH = 2.2;
const float LEE_WALL_WIDTH = 40.0;
// The inlet through the sandbar is a channel through sand, not through reef: it is INLET_DEPTH deeper than the floor beside
// it where it leaves the sandbar, shoals away within 40 m, and ends in a fan of sand that spreads out over the reef and
// down across the sill.
const float INLET_DEPTH = 3.5;
const float INLET_ENDS = 40.0;

// The wall that the reef's sheltered side falls away in: its line wanders, rounded masses stand out of it, and it has
// three ledges on the way down. `leePattern` is leeMounds there.
float leeWall(float along, float lumps, float leePattern) {
  float downTheWall = smoothstep(FORE_REEF_BEGINS + 2.0, FORE_REEF_BEGINS + 2.0 + LEE_WALL_WIDTH,
    along - 8.0 * wallMasses(lumps, leePattern) + 6.0 * leePattern);
  return -LEE_SILL_DEPTH - 0.5
    - (SEA_FLOOR_DEPTH - LEE_SILL_DEPTH - 0.5) * (downTheWall + 0.05 * sin(downTheWall * 18.85));
}

// The height of the reef from the crest out, where each zone runs into the next over a few metres: the crest, the fore
// reef and its grooves, the drop-off and the storm notches. `inside` is the height of the gardens they begin from,
// `gardenPattern` is gardenMounds and `ripples` the reef's small bumps, there.
float reefPastGardens(
  float x, float z, float direction, float distanceFromCentre, float along, float inside, float gardenPattern,
  float ripples
) {
  float exposure = seaExposure(direction);
  float ridge = ridgeFor(exposure);
  float highRidge = ridge * highRidgeAt(direction);
  float lee = leeSide(direction);
  float lumps = reefLumps(x, z);
  float blocks = fallenBlocks(lumps);
  float spurWave = spurWaveAt(direction);
  float edgeWave = edgeWaveAt(direction);
  float spursEnd = spursEndFor(spurWave, edgeWave);
  float dropBegins = dropOffBeginsFor(edgeWave);
  // The crest rises from its back to its top, which lies towards the sea. On the sheltered side it is a sill,
  // with patches of reef left standing on it.
  float crestBack = mix(CREST_DEPTH, mix(BEHIND_ARCH, BEHIND_RIDGE, highRidge), ridge);
  float crestTop = mix(CREST_DEPTH, mix(ARCH_TOP, RIDGE_TOP, highRidge), ridge);
  float open = -mix(crestBack, crestTop, smoothstep(CREST_BEGINS + 1.0, CREST_BEGINS + 15.0, along))
    + 0.1 * sin(x * 0.21 + 0.5) * sin(z * 0.19) + 0.5 * ripples;
  float leePattern = lee > 0.0 ? leeMounds(x, z) : 0.0;
  float sill = -LEE_SILL_DEPTH + 0.3 * leePattern + 0.5 * ripples;
  float crest = mix(open, sill, lee * (1.0 - leePatches(leePattern)));
  // The fore reef: the spurs' tops, the step down at their ends, and the terrace with its coral heads.
  float downTheSpurs = clamp((along - FORE_REEF_BEGINS) / (SPURS_END - FORE_REEF_BEGINS), 0.0, 1.5);
  float spurTops = -SPURS_BEGIN_DEPTH - (SPURS_END_DEPTH - SPURS_BEGIN_DEPTH) * downTheSpurs;
  float downTheTerrace = clamp((along - spursEnd - 5.0) / (dropBegins - spursEnd - 5.0), 0.0, 1.0);
  float terrace = -TERRACE_DEPTH - (FORE_REEF_FOOT - TERRACE_DEPTH) * downTheTerrace + ripples
    + TERRACE_HEAD_HEIGHT * terraceHeads(lumps, gardenPattern);
  float swellSide = mix(spurTops, terrace, smoothstep(spursEnd - 1.0, spursEnd + 7.0, along));
  float foreReef = lee > 0.0 ? mix(swellSide, leeWall(along, lumps, leePattern), lee) : swellSide;
  // The drop-off: rounded masses stand out of its face too, most halfway down.
  float downTheDrop = max(smoothstep(dropBegins, dropBegins + DROP_OFF_ENDS - DROP_OFF_BEGINS, along), lee);
  float dropOff = -FORE_REEF_FOOT - (SEA_FLOOR_DEPTH - FORE_REEF_FOOT) * downTheDrop
    + 10.0 * wallMasses(lumps, gardenPattern) * downTheDrop * (1.0 - downTheDrop);
  float reef = mix(inside, crest, smoothstep(CREST_BEGINS - 6.0, CREST_BEGINS + 6.0, along));
  reef = mix(reef, foreReef, smoothstep(FORE_REEF_BEGINS - 5.0, FORE_REEF_BEGINS + 5.0, along));
  reef = mix(reef, dropOff, smoothstep(dropBegins - 4.0, dropBegins + 4.0, along));
  // The grooves between the spurs, the surge channels they run on into and the chutes they run out as: deeper
  // down the reef, and on the flanks, where the spurs stand taller.
  float grooveDeep = mix(GROOVE_DEEP_AT_EDGE, GROOVE_DEEP_AT_END, smoothstep(FORE_REEF_BEGINS, SPURS_END, along))
    * (1.35 - 0.35 * exposure);
  reef -= grooveDeep * (1.0 - lee)
    * foreReefGroove(direction, distanceFromCentre, along, highRidge, exposure, spurWave, spursEnd);
  // The storm notches: the reef is cut down to a floor of fallen blocks, bigger in places, which slopes out to
  // the terrace; and below each the rubble that fell from it lies on the terrace.
  float inNotchLine = stormNotches(x, z, along, lumps);
  float notchFloor = -NOTCH_DEPTH_AT_HEAD
    - (TERRACE_DEPTH - NOTCH_DEPTH_AT_HEAD) * smoothstep(FORE_REEF_BEGINS - 15.0, SPURS_END + 5.0, along)
    + (1.0 + 1.2 * smoothstep(0.1, 0.5, gardenPattern)) * blocks;
  reef = mix(reef, min(reef, notchFloor), inNotchLine * notchCutAt(along, spursEnd));
  return reef + 1.1 * blocks * inNotchLine * notchRubbleAt(along, spursEnd);
}

// The height of the reef from the gardens out. `shallows` is the height of the shallows they begin from, and `ripples`
// the reef's small bumps, there.
float reefPastShallows(
  float x, float z, float direction, float distanceFromCentre, float along, float shallows, float ripples
) {
  float gardenPattern = gardenMounds(x, z);
  float highRidge = ridgeAt(direction) * highRidgeAt(direction);
  // The gardens; behind a high ridge their outer part is a bare flat instead, nearly level.
  float gardens = -GARDENS_DEPTH + GARDENS_RELIEF * gardenPattern + 0.5 * ripples;
  float bareFlat = -BEHIND_RIDGE + 0.3 * gardenPattern + 0.5 * ripples;
  gardens = mix(gardens, bareFlat, bareBehindRidge(highRidge, along));
  // (a basin lies wherever its pattern has it, in the bare flat as in the gardens)
  float basinFloor = -GARDENS_DEPTH - BASIN_DEPTH + 0.5 * GARDENS_RELIEF * gardenPattern + 0.5 * ripples;
  gardens = mix(gardens, min(gardens, basinFloor), gardenBasins(x, z, along));
  float reef = mix(shallows, gardens, smoothstep(GARDENS_BEGIN - 3.0, GARDENS_BEGIN + 13.0, along));
  return along > CREST_BEGINS - 6.0
    ? reefPastGardens(x, z, direction, distanceFromCentre, along, reef, gardenPattern, ripples)
    : reef;
}

// The height of the reef up to its outer end, `along` it. The rest is as in reefHeight.
float reefWithinItsEnd(
  float x, float z, float direction, float distanceFromCentre, float offshore, float along, float inlet
) {
  // Where the beach reaches SHALLOWS_DEPTH of water the shallows begin.
  float ripples = 0.1 * reefBumps(x, z);
  float shallows = -SHALLOWS_DEPTH - 0.012 * min(max(offshore, 0.0), GARDENS_BEGIN) + ripples;
  // (What lies further out is not worked out on the land and in the shallows, where it has no share: most of the
  // heights the program asks for as the page starts are asked for there.)
  float pastShallows = GARDENS_BEGIN - 3.0;
  float reef = along > pastShallows
    ? reefPastShallows(x, z, direction, distanceFromCentre, along, shallows, ripples)
    : shallows;
  // The inlet's fan of sand lies smooth over whatever the reef is there, sloping down as it runs out; the inlet
  // itself is cut into it by the sandbar and shoals away.
  float fanLevel = -mix(1.2, 2.2, smoothstep(10.0, 80.0, offshore)) + ripples;
  reef = mix(reef, fanLevel, inletFan(direction, distanceFromCentre, offshore));
  reef -= INLET_DEPTH * inlet * (1.0 - smoothstep(6.0, INLET_ENDS, offshore));
  return along > pastShallows ? cutByThePass(reef, x, z, along) : reef;
}

// The height of the ocean's reef at (x, z), `offshore` metres outside the shoreline (on land, of what lies under it);
// `inlet` is how much of the inlet lies there.
float reefHeight(float x, float z, float direction, float distanceFromCentre, float offshore, float inlet) {
  // `along` is how far off the beach this is, as it would lie due south, a little more or less so that the zones'
  // edges wander. Beyond the pass's fan, which reaches furthest out, all is the level sea floor.
  // (On the land and in the beach's own shallows it is that distance itself.)
  float along = offshore > REEF_BEGINS ? alongReefZones(x, z, alongReef(offshore, direction)) : offshore;
  return along > PASS_LOBE_ENDS
    ? -SEA_FLOOR_DEPTH
    : reefWithinItsEnd(x, z, direction, distanceFromCentre, offshore, along, inlet);
}
