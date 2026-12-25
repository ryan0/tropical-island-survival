// The front of a breaking wave that has stood up: where its places lie, as the breaker's own mesh draws it
// (breaker.vert.glsl) and as the cloud its white water throws up starts from it (surf-cloud.vert.glsl).
//
// Needs waves.glsl, noise (shaders/shared/noise) and billows.glsl; uBreakerShapes, uBillows, uTime, uWind and uDebugMode,
// declared by the includer; WIND_BLOWS (the way it blows, of unit length); and the numbers of the shapes' picture and of
// the path (SHAPE..., water-materials.ts).

// The strip's rows: the run ahead of the wave ends at the first of these shares of the way along, and there its front
// begins; the front ends at the second, which is the crest, and from there on it is the wave's back.
const vec2 FRONT_LIES = vec2(0.14, 0.80);
// The place on the front that is the lip's tip.
const float LIP_TIP = 0.14 + (0.80 - 0.14) * 0.5 * (SHAPE_UNDERSIDE_ENDS + SHAPE_TIP_ENDS);
// White water billows: its lumps stand out from its surface by this share of the wave's height, about their usual
// height in the picture.
const float BILLOWS_STAND = 0.45;
const float BILLOWS_USUAL = 0.21;
// And it is thrown up higher here than there: the mass stands between these shares of its height, in towers this many
// metres across that come and go as it runs on (so many a second).
const vec2 TOWERS_STAND = vec2(0.55, 0.92);
const float TOWERS_ACROSS = 4.2;
const float TOWERS_CHANGE = 0.35;

// The wind has a say in how heavy a wave breaks: one that blows with the wave pushes its crest over before it is ripe, and
// it spills; one against it holds it up, and it goes over later and hollower. By so much each, for the strongest wind
// along the wave's own way.
const vec2 WIND_SHAPES = vec2(0.30, 0.12);

// How strongly the wind blows along with a wave that travels this way (`heading`, of unit length): 1 a high wind from
// straight behind it, -1 one in its face.
float windWith(vec2 heading) {
  return uWind * dot(WIND_BLOWS, heading);
}

// How heavy a wave breaks here, 0 to 1, wind and all: `byTheFloor` is what breakingAt gives (timing.glsl).
float heavinessHere(float byTheFloor, vec2 heading) {
  float wind = windWith(heading) * step(-0.5, uDebugMode);
  return clamp(byTheFloor - WIND_SHAPES.x * max(wind, 0.0) + WIND_SHAPES.y * max(-wind, 0.0), 0.0, 1.0);
}

// How far the wave's front has become one white mass, 0 to 1: where a lip falls clear, as soon as it has landed and burst;
// where the white rolls down the face, when it has come right down.
const float ROLLER_LANDS_OVER = 0.45;
float landedAt(float crestStage, float heaviness) {
  float clear = fallsClear(heaviness);
  return smoothstep(mix(SHAPE_ROLLER_DOWN_BY - ROLLER_LANDS_OVER, 1.0, clear),
    mix(SHAPE_ROLLER_DOWN_BY, SHAPE_BURST_FORMED_BY, clear), crestStage);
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

// Or it goes down the wave's face as a roller, whose toe is the place on the path where the clear face ends, so wide either way. A small lip
// is thrown first, and the roller starts where that lands; and it is white so many stages after.
const float ROLLER_TOE = 0.14 + (0.80 - 0.14) * SHAPE_FACE_ENDS;
const float ROLLER_TOE_WIDE = 0.020;
const float ROLLER_WHITENS_OVER = 0.50;
// (A small lip's white starts where it strikes the face, at its tip, in so many stages, and is at the crest so many later:
// white all over at once, it hung on the face as a ruled curtain first.)
const float LIP_STRIKES_WHITE_IN = 0.14;
const float LIP_WHITE_CLIMBS = 0.45;
// Behind it the top of a small lip stays clear for a while, lit through, over these places on the path and until these
// stages. (Not where no lip is thrown: the white starts at the very crest there.)
const vec2 CREST_STAYS_CLEAR = vec2(0.70, 0.78);
const vec2 CREST_WHITENS = vec2(0.9, 1.9);
// The stage at which a wave so heavy begins to turn white: a soft one as it breaks, and others when their lip lands.
float whitensFrom(float heaviness) {
  return throwsLip(heaviness);
}
float rollerIsWhite(float crestStage, float partWay, float heaviness) {
  float since = crestStage - whitensFrom(heaviness);
  float upFromTip = max(partWay - LIP_TIP, 0.0) / (FRONT_LIES.y - LIP_TIP);
  float rolling = mix(smoothstep(0.0, ROLLER_WHITENS_OVER, since),
    smoothstep(0.0, LIP_STRIKES_WHITE_IN, since - LIP_WHITE_CLIMBS * upFromTip), throwsLip(heaviness));
  float clearCrest = throwsLip(heaviness) * smoothstep(CREST_STAYS_CLEAR.x, CREST_STAYS_CLEAR.y, partWay)
    * (1.0 - smoothstep(CREST_WHITENS.x, CREST_WHITENS.y, crestStage));
  return rolling * smoothstep(ROLLER_TOE - ROLLER_TOE_WIDE, ROLLER_TOE + ROLLER_TOE_WIDE, partWay) * (1.0 - clearCrest);
}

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

// How far a point of the front, so many wave heights ahead of the crest, is in the splash, 0 to 1. When the lip lands the
// front's lowest rows still lie far out on the water ahead, where the clear face ran in: white, they were a flat tongue
// before the splash. So white water is from the splash's own foot back, and by no more than this ahead of it.
const float WHITE_BEFORE_SPLASH = 0.12;
float inTheSplash(float frontAhead, float crestStage, float heaviness) {
  float splashFoot = frontPoint(FRONT_LIES.x, max(crestStage, SHAPE_BURST_FORMED_BY), heaviness).x;
  return 1.0 - smoothstep(splashFoot, splashFoot + WHITE_BEFORE_SPLASH, frontAhead);
}

// How white the front is there, 0 to 1, `upTheFront` from its foot (0) to the crest (1).
float whiteOnFront(float crestStage, float partWay, float upTheFront, float ofSplash, float heaviness) {
  float rolled = max(rollerIsWhite(crestStage, partWay, heaviness), landedAt(crestStage, heaviness));
  return mix(rolled, whiteHasClimbed(crestStage, upTheFront) * ofSplash, fallsClear(heaviness));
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

// How far ahead of the crest the foot of the front lies, in metres: so many of the wave's heights where the face is clear, and
// no further than so many metres. (A clear face rises gently out of the trough far ahead; white water has a blunt foot, and
// starts there: from the trough it had a pale skirt before it.)
const float FOOT_AHEAD = 2.1;
const float FOOT_AHEAD_AT_MOST = 7.5;
float footOfFront(float alongCrest, float crestStage, float heaviness, float waveHeight, float isWhiteMass) {
  float whiteFoot = frontPoint(FRONT_LIES.x, crestStage, heaviness).x + lobeOfMass(alongCrest, FRONT_LIES.x, crestStage, heaviness);
  return min(mix(FOOT_AHEAD, whiteFoot, isWhiteMass) * waveHeight, FOOT_AHEAD_AT_MOST);
}

// How high the front stands from the sea at its foot to its crest: as high as those two are apart, but for a wave whose foot
// is in the trough or on the back of another, which stands so many of its own heights at least and at most. (By its own
// height alone, the wave's front came down half a metre short of the sea wherever the wind had raised other waves, and the
// mesh made it good in an upright step, down which the ripples were smeared: a comb along the wave's foot.)
const vec2 FRONT_STANDS_WITHIN = vec2(0.7, 1.7);
float heightOfFront(float crestLevel, float seaAtFoot, float waveHeight) {
  return clamp(crestLevel - seaAtFoot, FRONT_STANDS_WITHIN.x * waveHeight, FRONT_STANDS_WITHIN.y * waveHeight);
}

// The lip is not thrown all along at once: here a stretch of it is a little ahead and there one hangs back, and its edge
// comes down as a ragged fringe. By up to half this much of its fall, in stretches this many metres long. (Not in shorter
// ones: the mesh's columns draw those as stairs.) The stage of the wave's breaking, as the lip has it here:
const float LIP_UNEVEN = 0.26;
const float LIP_UNEVEN_ACROSS = 3.4;
// And a soft wave does not go white all along at once: it lets go in places, metres apart, and between them the face is
// clear for a while yet, so that it comes down in tongues of every length. By up to half so many stages, in patches so many
// metres long, the broad ones, the short and the shortest, each with its share. (In shorter ones than these the mesh's
// columns, 0.4 m apart, drew the tip of a tongue as a tooth.)
const float ROLLER_UNEVEN = 3.6;
// (a small lip holds together better: so much of that)
const float LIP_ROLLER_UNEVEN = 0.60;
const vec3 ROLLER_UNEVEN_ACROSS = vec3(5.0, 2.6, 1.5);
const vec3 ROLLER_UNEVEN_SHARES = vec3(0.56, 0.30, 0.14);
// The short patches and the shortest change so fast, in patches a second: slower than the wave's own breaking goes on, or a
// place that has gone white goes clear again.
const vec2 ROLLER_UNEVEN_CHANGES = vec2(0.2, 0.28);
// It comes and goes over these stages: in fewer, the white of a place ahead of its time would draw back up the face.
const vec2 ROLLER_UNEVEN_COMES = vec2(-2.4, 0.4);
const vec2 ROLLER_UNEVEN_GOES = vec2(1.4, 4.4);
// It takes its time over it, too: its white goes down at so much of the pace of a lip that falls clear. But a small lip
// has not far to fall: it is down in so many stages, where a lip that falls clear takes one.
const float ROLLER_PACE = 0.72;
const float SMALL_LIP_LANDS = 0.70;
float stageOfLip(float crestStage, float alongCrest, float heaviness) {
  float lipInTheAir = smoothstep(0.0, 0.35, crestStage) * (1.0 - smoothstep(0.8, 1.0, crestStage));
  float rolling = smoothstep(ROLLER_UNEVEN_COMES.x, ROLLER_UNEVEN_COMES.y, crestStage)
    * (1.0 - smoothstep(ROLLER_UNEVEN_GOES.x, ROLLER_UNEVEN_GOES.y, crestStage));
  float fallsFar = smoothstep(0.25, 0.5, heaviness);
  float rollerPace = mix(ROLLER_PACE, 1.0, fallsFar);
  float lipLands = mix(mix(1.0 / ROLLER_PACE, SMALL_LIP_LANDS, throwsLip(heaviness)), 1.0, fallsFar);
  float ownStage = min(crestStage, 0.0) + clamp(crestStage / lipLands, 0.0, 1.0) + max(crestStage - lipLands, 0.0) * rollerPace;
  float letsGo = ROLLER_UNEVEN_SHARES.x * noise(vec2(alongCrest / ROLLER_UNEVEN_ACROSS.x, 8.3))
    + ROLLER_UNEVEN_SHARES.y * noise(vec2(alongCrest / ROLLER_UNEVEN_ACROSS.y, ROLLER_UNEVEN_CHANGES.x * uTime))
    + ROLLER_UNEVEN_SHARES.z * noise(vec2(alongCrest / ROLLER_UNEVEN_ACROSS.z, ROLLER_UNEVEN_CHANGES.y * uTime + 5.7)) - 0.5;
  return ownStage + LIP_UNEVEN * lipInTheAir * (noise(vec2(alongCrest / LIP_UNEVEN_ACROSS, 3.1)) - 0.5)
    + ROLLER_UNEVEN * mix(1.0, LIP_ROLLER_UNEVEN, throwsLip(heaviness)) * rolling * (1.0 - fallsFar) * letsGo;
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

// How far white water stands out of its cross-section here, in wave heights. (A roller's lumps are low: it slides down
// the face and lies on it, where a landed lip is thrown up.)
const float ROLLER_BILLOWS = 0.80;
float billowsStandOut(float direction, float alongTheSection, float heaviness, float onShore) {
  return BILLOWS_STAND * mix(ROLLER_BILLOWS, 1.0, fallsClear(heaviness))
    * (texture2D(uBillows, billowsPlace(direction, alongTheSection) * mix(1.0, SHORE_LUMPS_FINER, onShore)).b - BILLOWS_USUAL);
}
