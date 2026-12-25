// How white the front of a breaking wave is: the white climbs it from where a lip lands, or goes down its face as a roller.
//
// Needs breaker-front.glsl, up to frontPoint, and breaker-front-stage.glsl.

// The white climbs the front of the wave from where the lip lands: how far it has covered a place so high up the front
// (0 its foot, 1 the crest). It gets there this many stages after the landing, which is what the footage has: above the
// cloud the lip still falls as a curtain.
const float WHITE_CLIMBS = 0.60;
const vec2 WHITE_COMES = vec2(-0.04, 0.16);

float whiteHasClimbed(float crestStage, float upTheFront) {
  float climb = WHITE_CLIMBS * clamp(upTheFront, 0.0, 1.0);
  return smoothstep(WHITE_COMES.x, WHITE_COMES.y, crestStage - 1.0 - climb);
}

// Or it goes down the wave's face as a roller, whose toe is the place on the path where the clear face ends, so wide either
// way. A small lip is thrown first, and the roller starts where that lands; and it is white so many stages after.
const float ROLLER_TOE = FRONT_LIES.x + (FRONT_LIES.y - FRONT_LIES.x) * SHAPE_FACE_ENDS;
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
