// The front of a breaking wave that has stood up: where its places lie, as the breaker's own mesh draws it
// (breaker.vert.glsl) and as the cloud its white water throws up starts from it (surf-cloud.vert.glsl).
//
// Needs noise (shaders/shared/noise) and billows.glsl; uBreakerShapes, uBillows, uTime and uWind, declared by the
// includer; WIND_BLOWS (the way it blows, of unit length) and MAIN_SWELL_PERIOD; and SHAPE_PLACES, SHAPE_FIRST_STAGE, SHAPE_LAST_STAGE and SHAPE_BURST_FORMED_BY (water-materials.ts).

// The strip's rows: the run ahead of the wave ends at the first of these shares of the way along, and there its front
// begins; the front ends at the second, which is the crest, and from there on it is the wave's back.
const vec2 FRONT_LIES = vec2(0.14, 0.80);
// White water billows: its lumps stand out from its surface by this share of the wave's height, about their usual
// height in the picture.
const float BILLOWS_STAND = 0.45;
const float BILLOWS_USUAL = 0.21;
// And it is thrown up higher here than there: the mass stands between these shares of its height, in towers this many
// metres across that come and go as it runs on (so many a second).
const vec2 TOWERS_STAND = vec2(0.55, 0.92);
const float TOWERS_ACROSS = 4.2;
const float TOWERS_CHANGE = 0.35;

// How hollow a wave stands, 0 to 1. A big one throws its lip further than a small one; one of a long swell further than
// one of a short, by its period over the first of these, seconds, and by no less and no more than the other two.
const vec3 HOLLOW_BY_PERIOD = vec3(11.0, 0.5, 1.3);
// And the wind has a say: one that blows with the wave pushes its lip down before it is thrown, one against it holds it
// up. By so much each, for the strongest wind along the wave's own way.
const vec2 WIND_SHAPES = vec2(0.75, 0.30);

// How strongly the wind blows along with a wave that travels this way (`heading`, of unit length): 1 a high wind from
// straight behind it, -1 one in its face.
float windWith(vec2 heading) {
  return uWind * dot(WIND_BLOWS, heading);
}

float hollownessOf(float breakerHeight, vec2 heading) {
  float thrown = smoothstep(0.8, 1.9, breakerHeight)
    * clamp(MAIN_SWELL_PERIOD / HOLLOW_BY_PERIOD.x, HOLLOW_BY_PERIOD.y, HOLLOW_BY_PERIOD.z);
  float wind = windWith(heading);
  return clamp(thrown * (1.0 - WIND_SHAPES.x * max(wind, 0.0) + WIND_SHAPES.y * max(-wind, 0.0)), 0.0, 1.0);
}

// How far the lip has landed and burst into the white mass, 0 to 1.
float landedAt(float crestStage) {
  return smoothstep(1.0, SHAPE_BURST_FORMED_BY, crestStage);
}

// The white climbs the front of the wave from where the lip lands: how far it has covered a place so high up the front
// (0 its foot, 1 the crest). It gets there this many stages after the landing, which is what the footage has: above the
// cloud the lip still falls as a curtain.
const float WHITE_CLIMBS = 0.60;
const vec2 WHITE_COMES = vec2(-0.04, 0.16);

float whiteHasClimbed(float crestStage, float upTheFront) {
  float climb = WHITE_CLIMBS * clamp(upTheFront, 0.0, 1.0);
  return smoothstep(WHITE_COMES.x, WHITE_COMES.y, crestStage - 1.0 - climb);
}

// Where a place on the front lies at a stage of the wave's breaking, for a wave so hollow: (ahead of the crest; up from
// the wave's foot; how far the wave has carried the water there along with it; and how far down the front from the crest
// it is, along the cross-section), in wave heights. The picture is two wide, a wave that is not hollow on the left and a
// hollow one on the right.
vec4 frontPoint(float partWay, float crestStage, float hollowness) {
  float place = clamp((partWay - FRONT_LIES.x) / (FRONT_LIES.y - FRONT_LIES.x), 0.0, 1.0);
  float across = (place * (SHAPE_PLACES - 1.0) + 0.5) / (2.0 * SHAPE_PLACES);
  float down = (crestStage - SHAPE_FIRST_STAGE) / (SHAPE_LAST_STAGE - SHAPE_FIRST_STAGE);
  vec4 plain = texture2D(uBreakerShapes, vec2(across, down));
  vec4 hollow = texture2D(uBreakerShapes, vec2(across + 0.5, down));
  return mix(plain, hollow, hollowness);
}

// How far a point of the front, so many wave heights ahead of the crest, is in the splash, 0 to 1. When the lip lands the
// front's lowest rows still lie far out on the water ahead, where the clear face ran in: white, they were a flat tongue
// before the splash. So white water is from the splash's own foot back, and by no more than this ahead of it.
const float WHITE_BEFORE_SPLASH = 0.12;
float inTheSplash(float frontAhead, float crestStage, float hollowness) {
  float splashFoot = frontPoint(FRONT_LIES.x, max(crestStage, SHAPE_BURST_FORMED_BY), hollowness).x;
  return 1.0 - smoothstep(splashFoot, splashFoot + WHITE_BEFORE_SPLASH, frontAhead);
}

// By how much higher or lower the white mass is thrown up here, metres along the crest: as a share of its height.
// (Not at the crest, where the front meets the wave's back.)
float towerOfMass(float alongCrest, float partWay, float landed) {
  float towerHere = smoothstep(0.30, 0.85, noise(vec2(alongCrest / TOWERS_ACROSS, uTime * TOWERS_CHANGE)));
  float mayTower = landed * (1.0 - smoothstep(0.62, FRONT_LIES.y, partWay));
  return mix(1.0, mix(TOWERS_STAND.x, TOWERS_STAND.y, towerHere), mayTower);
}

// And its foot runs out further here than there, in lobes this many metres across, by so much less or more than the
// cross-section has it, in wave heights: even, it was the edge of a ribbon.
const vec2 LOBES_REACH = vec2(-0.35, 0.95);
// They come as the heap runs on, at these stages of the wave's breaking: as soon as the lip lands they were a flat tongue.
const vec2 LOBES_COME = vec2(1.3, 2.3);
// (what is drawn on the front goes out with them: the way along it is so much longer for each metre)
const float LOBES_LENGTHEN = 0.7;
const float LOBES_ACROSS = 2.6;
const float LOBES_CHANGE = 0.55;
float lobeOfMass(float alongCrest, float partWay, float crestStage) {
  float lobeHere = 0.60 * noise(vec2(alongCrest / LOBES_ACROSS, uTime * LOBES_CHANGE + 17.0))
    + 0.40 * noise(vec2(alongCrest * 2.7 / LOBES_ACROSS, uTime * 1.7 * LOBES_CHANGE + 5.0));
  float isLow = 1.0 - smoothstep(FRONT_LIES.x + 0.16, FRONT_LIES.x + 0.46, partWay);
  return mix(LOBES_REACH.x, LOBES_REACH.y, smoothstep(0.2, 0.8, lobeHere)) * isLow
    * smoothstep(LOBES_COME.x, LOBES_COME.y, crestStage);
}

// The lip is not thrown all along at once: here a stretch of it is a little ahead and there one hangs back, and its edge
// comes down as a ragged fringe. By up to half this much of its fall, in stretches this many metres long. (Not in shorter
// ones: the mesh's columns draw those as stairs.) The stage of the wave's breaking, as the lip has it here:
const float LIP_UNEVEN = 0.26;
const float LIP_UNEVEN_ACROSS = 3.4;
float stageOfLip(float crestStage, float alongCrest) {
  float lipInTheAir = smoothstep(0.0, 0.35, crestStage) * (1.0 - smoothstep(0.8, 1.0, crestStage));
  return crestStage + LIP_UNEVEN * lipInTheAir * (noise(vec2(alongCrest / LIP_UNEVEN_ACROSS, 3.1)) - 0.5);
}
// The place on the front that is the lip's tip.
const float LIP_TIP = 0.14 + (0.80 - 0.14) * 0.5 * (SHAPE_UNDERSIDE_ENDS + SHAPE_TIP_ENDS);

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

// How far white water stands out of its cross-section here, in wave heights.
float billowsStandOut(float direction, float alongTheSection) {
  return BILLOWS_STAND * (texture2D(uBillows, billowsPlace(direction, alongTheSection)).b - BILLOWS_USUAL);
}
