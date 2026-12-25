// What covers the ocean's reef, by the same patterns that shape its ground: where it is high ground, and where bare rock. The
// ground's colouring reads it from a picture (reef-cover-picture.ts), and the program places the corals by it.
#include "reef-patterns"
#include "reef-zones"
#include "reef-grooves"
#include "storm-notches"
#include "reef-pass"

// How much of the floor is high ground from the crest out, 0 to 1 (reefHighGround): `inside` is how much of the gardens
// they begin from, and `gardenPattern` is gardenMounds, there.
float highGroundPastGardens(
  float x, float z, float direction, float distanceFromCentre, float along, float inside, float gardenPattern
) {
  float lee = leeSide(direction);
  float lumps = reefLumps(x, z);
  float exposure = seaExposure(direction);
  float highRidge = ridgeFor(exposure) * highRidgeAt(direction);
  float spurWave = spurWaveAt(direction);
  float edgeWave = edgeWaveAt(direction);
  float spursEnd = spursEndFor(spurWave, edgeWave);
  float groove = foreReefGroove(direction, distanceFromCentre, along, highRidge, exposure, spurWave, spursEnd);
  float betweenGrooves = 1.0 - smoothstep(0.08, 0.5, groove);
  float onCrest = lee > 0.0 ? mix(betweenGrooves, leePatches(leeMounds(x, z)), lee) : betweenGrooves;
  // (on the terrace: patches and heads of coral, and the chutes' sand between)
  float onTerrace = max(smoothstep(-0.3, 0.3, gardenPattern), terraceHeads(lumps, gardenPattern))
    * (1.0 - smoothstep(0.05, 0.2, groove));
  float spurs = mix(betweenGrooves, onTerrace, smoothstep(spursEnd, spursEnd + 8.0, along));
  float high = mix(inside, onCrest, smoothstep(CREST_BEGINS - 6.0, CREST_BEGINS + 6.0, along));
  high = mix(high, spurs, smoothstep(FORE_REEF_BEGINS - 5.0, FORE_REEF_BEGINS + 5.0, along));
  float dropBegins = dropOffBeginsFor(edgeWave);
  high *= 1.0 - smoothstep(dropBegins, dropBegins + 16.0, along);
  float inNotchLine = stormNotches(x, z, along, lumps);
  return mix(high, fallenBlocks(lumps), inNotchLine * max(notchCutAt(along, spursEnd), notchRubbleAt(along, spursEnd)));
}

// How much of the reef's floor at (x, z) is high ground, 0 to 1: the mounds of the gardens (few on the bare flat
// behind a high ridge), the crest between its surge channels (on the lee side, its patches), the spurs of the fore
// reef, the heads and patches of the terrace, the blocks in a storm notch and below it, and the ridge across the
// pass. Coral and rock grow on the high ground; sand lies in the pools, the grooves and their chutes, the pass, its
// fan and the inlet's, and over the shallows (terrain-colour.glsl).
float reefHighGround(float x, float z) {
  float distanceFromCentre = sqrt(x * x + z * z);
  float direction = atan(z, x);
  float offshore = distanceFromCentre - islandR(direction);
  float along = alongReefZones(x, z, alongReef(offshore, direction));
  float gardenPattern = gardenMounds(x, z);
  float ridge = ridgeAt(direction);
  // (a basin's floor is sand; behind the crest the heads are rock and coral, and a pothole's floor sand)
  float mounds = smoothstep(-0.15, 0.45, gardenPattern)
    * (1.0 - 0.8 * bareBehindRidge(ridge * highRidgeAt(direction), along)) * (1.0 - gardenBasins(x, z, along));
  float strip = behindCrestStrip(along, ridge);
  mounds = strip > 0.0
    ? max(mounds, strip * stripHeads(x, z)) * (1.0 - strip * stripPotholes(x, z))
    : mounds;
  float high = mounds * smoothstep(GARDENS_BEGIN - 3.0, GARDENS_BEGIN + 13.0, along);
  high = along > CREST_BEGINS - 6.0
    ? highGroundPastGardens(x, z, direction, distanceFromCentre, along, high, gardenPattern)
    : high;
  float besidePass = besideThePass(x, z);
  float passSide = onThePassSide(x, z);
  high = mix(high, passRidge(along), reefPass(besidePass, along) * passSide);
  // (the pass's fan is sand, where it lies beyond the spurs)
  float spursEnd = spursEndFor(spurWaveAt(direction), edgeWaveAt(direction));
  float onPassLobe = (1.0 - smoothstep(0.7, 1.0, acrossPassLobe(besidePass, along)))
    * smoothstep(spursEnd - 5.0, spursEnd + 5.0, along) * passSide;
  return high * (1.0 - onPassLobe) * (1.0 - inletFan(direction, distanceFromCentre, offshore));
}

// How much of the floor at (x, z) is bare reef rock, 0 to 1: the flat behind a high ridge. (The crest's own rock
// is told by its zone: terrain-colour.glsl.)
float reefPavement(float x, float z) {
  float distanceFromCentre = sqrt(x * x + z * z);
  float direction = atan(z, x);
  float along = alongReefZones(x, z, alongReef(distanceFromCentre - islandR(direction), direction));
  return bareBehindRidge(ridgeAt(direction) * highRidgeAt(direction), along)
    * (1.0 - reefPass(besideThePass(x, z), along) * onThePassSide(x, z));
}
