// The front of a breaking wave that has stood up: where its places lie, as the breaker's own mesh draws it
// (breaker.vert.glsl) and as the cloud its white water throws up starts from it (surf-cloud.vert.glsl).
//
// How far its breaking has gone is breaker-front-stage.glsl's to say, and how white it is breaker-front-white.glsl's.
//
// Needs waves.glsl, noise (shaders/shared/noise) and billows.glsl; uBreakerShapes, uBillows, uTime, uWind and uDebugMode,
// declared by the includer; WIND_BLOWS (the way it blows, of unit length); and the numbers of the shapes' picture and of
// the path (SHAPE..., sea-defines.ts).

#include "breaker-front-stage"

// The strip's rows: the run ahead of the wave ends at the first of these shares of the way along, and there its front
// begins; the front ends at the second, which is the crest, and from there on it is the wave's back.
const vec2 FRONT_LIES = vec2(0.14, 0.80);
// The place on the front that is the lip's tip.
const float LIP_TIP = FRONT_LIES.x + (FRONT_LIES.y - FRONT_LIES.x) * 0.5 * (SHAPE_UNDERSIDE_ENDS + SHAPE_TIP_ENDS);

// Where a place on the front lies at a stage of the wave's breaking, for a wave so heavy: (ahead of the crest; up from
// the wave's foot; how far the wave has carried the water there along with it; and how far down the front from the crest
// it is, along the cross-section), in wave heights. The picture has the shapes side by side, the softest on the left: the
// two nearest are mixed.
vec4 frontPoint(float partWay, float crestStage, float heaviness) {
  float place = clamp((partWay - FRONT_LIES.x) / (FRONT_LIES.y - FRONT_LIES.x), 0.0, 1.0);
  float inShape = (place * (SHAPE_PLACES - 1.0) + 0.5) / SHAPE_PLACES;
  float down = (crestStage - SHAPE_FIRST_STAGE) / (SHAPE_LAST_STAGE - SHAPE_FIRST_STAGE);
  float onScale = clamp(heaviness, 0.0, 1.0) * (SHAPES_ON_SCALE - 1.0);
  float softer = min(floor(onScale), SHAPES_ON_SCALE - 2.0);
  vec4 asSofter = texture2D(uBreakerShapes, vec2((softer + inShape) / SHAPES_ON_SCALE, down));
  vec4 asHeavier = texture2D(uBreakerShapes, vec2((softer + 1.0 + inShape) / SHAPES_ON_SCALE, down));
  return mix(asSofter, asHeavier, onScale - softer);
}

#include "breaker-front-white"

// The white mass is thrown up higher here than there: it stands between these shares of its height, in towers this many
// metres across that come and go as it runs on (so many a second).
const vec2 TOWERS_STAND = vec2(0.55, 0.92);
const float TOWERS_ACROSS = 4.2;
const float TOWERS_CHANGE = 0.35;
// By how much, metres along the crest: as a share of its height.
// (Not at the crest, where the front meets the wave's back.)
float towerOfMass(float alongCrest, float partWay, float landed) {
  float towerHere = smoothstep(0.30, 0.85, noise(vec2(alongCrest / TOWERS_ACROSS, uTime * TOWERS_CHANGE)));
  float mayTower = landed * (1.0 - smoothstep(0.62, FRONT_LIES.y, partWay));
  return mix(1.0, mix(TOWERS_STAND.x, TOWERS_STAND.y, towerHere), mayTower);
}

// And its foot runs out further here than there, in lobes this many metres across, by so much less or more than the
// cross-section has it, in wave heights: even, it was the edge of a ribbon.
const vec2 LOBES_REACH = vec2(-0.75, 0.75);
// They come as soon as the lip has landed, at these stages of the wave's breaking: later, the splash's foot was a straight
// low wall at first, and on the shore, seen along the wave, it looked cut off with a knife.
const vec2 LOBES_COME = vec2(1.02, 1.5);
// (what is drawn on the front goes out with them: the way along it is so much longer for each metre)
const float LOBES_LENGTHEN = 0.7;
const float LOBES_ACROSS = 1.8;
const float LOBES_CHANGE = 0.55;
// (Where the white rolls down the face it comes down in tongues already, one stretch well before the next: there they are
// so much of that. Whole, they came on within a metre from one tongue to the next, and cut the foot into square steps.)
const float ROLLER_LOBES = 0.25;
float lobeOfMass(float alongCrest, float partWay, float crestStage, float heaviness) {
  float lobeHere = 0.60 * noise(vec2(alongCrest / LOBES_ACROSS, uTime * LOBES_CHANGE + 17.0))
    + 0.40 * noise(vec2(alongCrest * 2.7 / LOBES_ACROSS, uTime * 1.7 * LOBES_CHANGE + 5.0));
  float isLow = 1.0 - smoothstep(FRONT_LIES.x + 0.16, FRONT_LIES.x + 0.46, partWay);
  return mix(LOBES_REACH.x, LOBES_REACH.y, smoothstep(0.2, 0.8, lobeHere)) * isLow
    * mix(ROLLER_LOBES, 1.0, fallsClear(heaviness)) * smoothstep(LOBES_COME.x, LOBES_COME.y, crestStage);
}

// How far ahead of the crest the foot of the front lies, in metres: so many of the wave's heights where the face is clear,
// and no further than so many metres. (A clear face rises gently out of the trough far ahead; white water has a blunt foot,
// and starts there: from the trough it had a pale skirt before it.)
const float FOOT_AHEAD = 2.1;
const float FOOT_AHEAD_AT_MOST = 7.5;
float footOfFront(float alongCrest, float crestStage, float heaviness, float waveHeight, float isWhiteMass) {
  float whiteFoot = frontPoint(FRONT_LIES.x, crestStage, heaviness).x
    + lobeOfMass(alongCrest, FRONT_LIES.x, crestStage, heaviness);
  return min(mix(FOOT_AHEAD, whiteFoot, isWhiteMass) * waveHeight, FOOT_AHEAD_AT_MOST);
}

// How high the front stands from the sea at its foot to its crest: as high as those two are apart, but for a wave whose
// foot is in the trough or on the back of another, which stands so many of its own heights at least and at most. (By its
// own height alone, the wave's front came down half a metre short of the sea wherever the wind had raised other waves, and
// the mesh made it good in an upright step, down which the ripples were smeared: a comb along the wave's foot.)
const vec2 FRONT_STANDS_WITHIN = vec2(0.7, 1.7);
float heightOfFront(float crestLevel, float seaAtFoot, float waveHeight) {
  return clamp(crestLevel - seaAtFoot, FRONT_STANDS_WITHIN.x * waveHeight, FRONT_STANDS_WITHIN.y * waveHeight);
}

// The crest is no ruled line: small waves ride over it with the wind, and it stands in peaks so many metres apart, the
// broad and the short ones. By up to half this much of the wave's height, in a calm and in a high wind. (No shorter: the
// mesh's columns are 0.4 m apart.) The whole wave is so much higher or lower there, by how high up it a place lies: the
// crest's own rows alone stood out of the water behind them as a blade.
const vec2 CREST_CHOP = vec2(0.10, 0.30);
const vec2 CREST_CHOP_ACROSS = vec2(2.6, 1.1);
const vec2 CREST_CHOP_CHANGES = vec2(0.6, 1.1);
float chopOnCrest(float alongCrest, float windStrength) {
  float peaks = 0.6 * noise(vec2(alongCrest / CREST_CHOP_ACROSS.x, uTime * CREST_CHOP_CHANGES.x))
    + 0.4 * noise(vec2(alongCrest / CREST_CHOP_ACROSS.y + 9.0, uTime * CREST_CHOP_CHANGES.y)) - 0.5;
  return peaks * mix(CREST_CHOP.x, CREST_CHOP.y, windStrength);
}

// White water billows: its lumps stand out from its surface by this share of the wave's height, about their usual
// height in the picture.
const float BILLOWS_STAND = 0.45;
const float BILLOWS_USUAL = 0.21;
// How far white water stands out of its cross-section here, in wave heights. (A roller's lumps are low: it slides down
// the face and lies on it, where a landed lip is thrown up.)
const float ROLLER_BILLOWS = 0.80;
float billowsStandOut(float direction, float alongTheSection, float heaviness, float onShore) {
  return BILLOWS_STAND * mix(ROLLER_BILLOWS, 1.0, fallsClear(heaviness))
    * (texture2D(uBillows, billowsPlace(direction, alongTheSection) * mix(1.0, SHORE_LUMPS_FINER, onShore)).b - BILLOWS_USUAL);
}
