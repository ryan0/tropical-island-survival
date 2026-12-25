// Where on the reef a spot lies, and what kind of reef is there: how far along it, how hard the sea beats on it, how much
// of a ridge its crest is. (shore.glsl says where each zone begins.)
#include "shore"

// The sea floor beyond the reef lies SEA_FLOOR_DEPTH down, and the ground goes no deeper.
const float SEA_FLOOR_DEPTH = 30.5;
// The spurs of the fore reef end at SPURS_END along the reef, some sooner and some later.
const float SPURS_END = 183.0;

// How far along the reef a spot lies for the purpose of its zones: a few metres more or less than its distance,
// so that the zones' edges wander.
float alongReefZones(float x, float z, float along) {
  return along + 5.0 * sin(x * 0.045 + 1.7) * sin(z * 0.051 + 0.3) * smoothstep(20.0, 60.0, along);
}

// How far round to the sheltered side a direction lies: 0 round the south and the flanks, 1 round the north.
float leeSide(float direction) {
  return smoothstep(0.62, 0.85, 0.5 - 0.5 * sin(direction));
}

// How hard the sea beats on a stretch of the reef: 1 round the south, where the swell arrives; about a half on the
// east, which the wind's waves reach; a third on the west; 0 round the north.
float seaExposure(float direction) {
  return clamp(0.45 + 0.6 * sin(direction) + 0.1 * cos(direction), 0.0, 1.0);
}

// How much of a ridge the crest is, 0 to 1, for the sea's exposure there: it grows only where the sea beats on
// the reef.
float ridgeFor(float exposure) {
  return smoothstep(0.3, 0.7, exposure);
}

// The same, for a direction.
float ridgeAt(float direction) {
  return ridgeFor(seaExposure(direction));
}

// And how high a ridge: 1 where the reef bulges towards the sea, 0 (a low arch) where it curves away.
float highRidgeAt(float direction) {
  return smoothstep(-0.25, 0.45, reefHeadlands(direction) / REEF_HEADLAND);
}

// The bare flat behind a high ridge: 1 on it, 0 where the gardens grow. `highRidge` is how much of a high ridge
// the crest is here, `along` the distance along the reef.
float bareBehindRidge(float highRidge, float along) {
  return highRidge * smoothstep(78.0, 102.0, along);
}

// The strip of heads and potholes behind the crest: 1 in it, 0 outside. `along` is the distance along the reef,
// `ridge` how much of a ridge the crest is here (none on the sheltered sides, where there is no strip).
// (docs/REEF.md, the gardens: a real head there is 1 to 8 m across, flat-topped and awash at low water, and a
// pothole 1.5 to 3. They are places on a level floor, of rock and coral and of sand: what stands or grows on
// one is a model's to draw. For a night the ground itself rose and sank at them, three of its squares across,
// and each was plainly a few flat faces.)
float behindCrestStrip(float along, float ridge) {
  return ridge * smoothstep(CREST_BEGINS - 28.0, CREST_BEGINS - 20.0, along)
    * (1.0 - smoothstep(CREST_BEGINS - 7.0, CREST_BEGINS + 1.0, along));
}

// The waves round the rim that no two spurs alike are made from, each -1 to 1: `spurWave` says which grooves are
// deep and which spurs long, `edgeWave` where the spurs' ends and the drop-off's lip stand further out. (Whole
// numbers multiply the direction, or the ground would have a seam due west.)
float spurWaveAt(float direction) {
  return sin(direction * 31.0 + 1.3);
}

float edgeWaveAt(float direction) {
  return sin(direction * 13.0 + 0.9);
}

// How far along the reef the spurs end, and the drop-off begins, where those waves are as given.
float spursEndFor(float spurWave, float edgeWave) {
  return SPURS_END + 8.0 * edgeWave + 5.0 * spurWave;
}

float dropOffBeginsFor(float edgeWave) {
  return DROP_OFF_BEGINS + 6.0 * edgeWave;
}

// The fan of sand outside the inlet: 1 on it, 0 off it. It widens as it runs out, and is gone by 80 m off the
// sandbar.
float inletFan(float direction, float distanceFromCentre, float offshore) {
  return offshore < 80.0
    ? passChannel(direction, distanceFromCentre, 0.02) * smoothstep(-2.0, 8.0, offshore)
      * (1.0 - smoothstep(35.0, 80.0, offshore))
    : 0.0;
}
