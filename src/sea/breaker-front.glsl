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
// The front of white water is so many wave heights long, along its cross-section.
const float WHITE_FRONT_LENGTH = 2.3;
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
// the wave's foot; and how far the wave has carried the water there along with it), in wave heights. The picture is two wide, a wave that is not hollow on the left and a hollow one on
// the right.
vec3 frontPoint(float partWay, float crestStage, float hollowness) {
  float place = clamp((partWay - FRONT_LIES.x) / (FRONT_LIES.y - FRONT_LIES.x), 0.0, 1.0);
  float across = (place * (SHAPE_PLACES - 1.0) + 0.5) / (2.0 * SHAPE_PLACES);
  float down = (crestStage - SHAPE_FIRST_STAGE) / (SHAPE_LAST_STAGE - SHAPE_FIRST_STAGE);
  vec4 plain = texture2D(uBreakerShapes, vec2(across, down));
  vec4 hollow = texture2D(uBreakerShapes, vec2(across + 0.5, down));
  return mix(plain.xyz, hollow.xyz, hollowness);
}

// By how much higher or lower the white mass is thrown up here, metres along the crest: as a share of its height.
// (Not at the crest, where the front meets the wave's back.)
float towerOfMass(float alongCrest, float partWay, float landed) {
  float towerHere = smoothstep(0.30, 0.85, noise(vec2(alongCrest / TOWERS_ACROSS, uTime * TOWERS_CHANGE)));
  float mayTower = landed * (1.0 - smoothstep(0.62, FRONT_LIES.y, partWay));
  return mix(1.0, mix(TOWERS_STAND.x, TOWERS_STAND.y, towerHere), mayTower);
}

// How far down its front a place on white water lies, along its cross-section from the crest, in metres.
float downWhiteFront(float partWay, float waveHeight) {
  return (FRONT_LIES.y - partWay) / (FRONT_LIES.y - FRONT_LIES.x) * WHITE_FRONT_LENGTH * waveHeight;
}

// How far white water stands out of its cross-section here, in wave heights.
float billowsStandOut(float direction, float alongTheSection) {
  return BILLOWS_STAND * (texture2D(uBillows, billowsPlace(direction, alongTheSection)).b - BILLOWS_USUAL);
}
