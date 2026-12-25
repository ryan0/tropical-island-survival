// A roller's puff: on the front of the white water, a little further down it at each moment of its life. Until the lip lands
// it is froth that hangs along the lip's edge.
//
// Goes by the wave at its crest (surf-cloud.vert.glsl) and breaker-front.glsl. Sets rollerPlace (x and z), rollerHeight
// over the still sea, rollerRadius in wave heights, and rollerThick; ofLife, how far it is through its life, 0 to 1, and
// ownNow, a number of its own that is another at each life; and isFroth.

// A roller's puff lives so many seconds, and moves down the front over this much of its path; the first and the last
// places on the path where one starts (FRONT_LIES has where the front begins and ends).
const float ROLLER_SECONDS = 1.5;
const float ROLLER_TUMBLES = 0.16;
// (Many of them at the very crest: it was a ruled line between the bursts.)
const vec2 ROLLERS_START = vec2(0.13, 1.60);
// (Lower on the shore. One stands beside those waves and looks along them, and what shows is the near edge of the white:
// bare, it was cut out with a knife.)
const float SHORE_ROLLERS_START_TO = 0.90;
// Its radius, in wave heights, from one puff to the next; and how far it stands out of the front, in radii.
const vec2 ROLLER_RADIUS = vec2(0.38, 0.85);
// (thinner than a burst's: it blurs the water it lies on)
const float ROLLER_THICK = 0.8;
const float ROLLER_STANDS_OUT = 0.22;
// Where the wave is a low bore, they stand on it as far ahead of its crest as its white reaches (bore-size.glsl). (Further,
// those at the foot of a big one stood a metre beyond it, a row of pale pads on clear water.) The foot of a torn one is open
// water: its puffs are thinner towards it, down to this share.
const float TORN_FOOT_THIN = 0.12;
// A bore this high, in metres, begins to have them, and one this high has them all.
const vec2 ROLLERS_FROM = vec2(0.10, 0.30);
// While a soft wave's white goes down its face it has little air in it: its puffs are so large, and so thick, beside those
// of a landed lip.
const vec2 SOFT_ROLLERS = vec2(0.62, 0.85);
// It starts as low froth on the crest: its puffs are so large at first, and full size so many stages on.
const vec2 SOFT_STARTS_LOW = vec2(0.22, 1.10);
// And they come by degrees, over so many stages, those of a lip that falls clear at once: whole from the first, they were
// tufts of wool on a crest that was still clear water.
const vec2 PUFFS_COME_IN = vec2(0.55, 0.06);
// (On the shore those of a lip that falls clear take so long: a stage is over sooner there, and six hundredths
// of one was a frame.)
const float SHORE_PUFFS_COME_IN = 0.26;
// They stand where the front is this white, and are whole where it is so white. (Under a lip that is not quite clear of
// the face, only where it is whiter by so much: as smoke they hung in its shade.)
const vec2 PUFFS_ON_WHITE = vec2(0.08, 0.40);
const float PUFFS_UNDER_LIP = 0.40;
// And they stand on white water alone: from where the wave is this white to where it is so much so. (As a bore dies the
// water's shader draws it in to a line, BORE_SPREADS, and then not at all, BORE_WHITE_FROM in
// water-colour/functions/bores.glsl: puffs that only thinned with it were left hanging before it, a ladder of white bars on
// clear water.)
const vec2 ROLLERS_STAND_ON_WHITE = vec2(0.50, 0.95);
// As a wave runs up the sand they go, between so many metres off the beach. (Standing to the last, they were a rope of tufts
// along the water's edge.)
const vec2 ROLLERS_END_OFF_BEACH = vec2(0.6, 3.0);
// The froth on the lip's edge: how large, in wave heights, from one puff to the next; how thick; so far back along the lip at
// most; how far it hangs under it, in wave heights; between which moments it comes, and goes (the lip lands at 1).
const vec2 FROTH_RADIUS = vec2(0.035, 0.075);
const vec2 FROTH_THICK = vec2(0.68, 0.28);
const float FROTH_BACK = 0.05;
const float FROTH_HANGS = 0.02;
// (On the shore, where the lip is a hand thick and the eye a stride from it, so many wave heights further up: hung as low as
// on the reef, it was white dashes under its edge.)
const float SHORE_FROTH_UP = 0.035;
// (thick at first and thin later, between these moments: the sheet has a bright edge of its own by then)
const vec2 FROTH_THINS = vec2(0.35, 0.75);
const vec4 FROTH_COMES = vec4(0.04, 0.34, 0.94, 1.0);
// (on the shore later: there a wave goes over within a stride of where it still stands, and wide low froth on a lip not yet
// thrown stuck out past its end as a comb)
const vec2 SHORE_FROTH_COMES = vec2(0.30, 0.60);

float lifeNow = uTime / ROLLER_SECONDS + own;
float ofLife = fract(lifeNow);
float ownNow = fract(own + 0.618 * floor(lifeNow));
// (as many low as high: at its top they hide the solid water's edge, at its foot the line where it meets the sea)
float startsAt = mix(ROLLERS_START.x, mix(ROLLERS_START.y, SHORE_ROLLERS_START_TO, onShore), 
  max(number, 1e-3) + 0.12 * (ownNumber(ownNow, 1.0) - 0.5));
// (while a soft wave's white goes down its face they ride on it, and gather at its toe, where it boils)
float onRoller = (1.0 - clear) * (1.0 - landed) * stoodUp;
// (at first a small lip's hang along its edge: its hollow is still there behind that, and the toe is up in it)
float whiteFrom = whitensFrom(heaviness);
float lipIsThere = throwsLip(heaviness) * (1.0 - smoothstep(0.0, SHAPE_LIP_FILLS_IN, crestStage - whiteFrom));
float lowest = mix(FRONT_LIES.x + 0.03, mix(ROLLER_TOE + ROLLER_TOE_WIDE, LIP_TIP, lipIsThere), onRoller);
float partWay = clamp(startsAt - ROLLER_TUMBLES * ofLife, lowest, FRONT_LIES.y - 0.01);
// (the froth hangs on the lip until it lands; a roller, which has none, has its puffs from the first)
float isFroth = (1.0 - wavesAgo) * (1.0 - isBurst) * (1.0 - step(whiteFrom, crestStage));
float ownBack = ownNumber(own, 1.0);
partWay = mix(partWay, LIP_TIP + FROTH_BACK * ownBack * ownBack, isFroth);
vec4 onFront = frontPoint(partWay, crestStage, heaviness);
float ofSplash = mix(1.0, inTheSplash(onFront.x, crestStage, heaviness), stoodUp);
float upTheFront = onFront.y;
onFront.y *= towerOfMass(alongCrest, partWay, landed);
onFront.xw += lobeOfMass(alongCrest, partWay, crestStage, heaviness) * vec2(1.0, LOBES_LENGTHEN);
float depthThere = depthForWhiteAt(crestPoint, texture2D(uSeaFloor, crestPoint / SEA_PICTURE_SPAN + 0.5).z);
float howWhite = mix(whiteWaterAt(brokenAt(crestStage), waveHeight, depthThere),
  shoreWaveIsWhite(crestStage, MAIN_SWELL_CAN_PLUNGE), onShore);
float ofWhiteWater = howWhite * smoothstep(ROLLERS_STAND_ON_WHITE.x, ROLLERS_STAND_ON_WHITE.y, howWhite)
  * smoothstep(ROLLERS_FROM.x, ROLLERS_FROM.y, waveHeight) * crestPlace.w
  * mix(1.0, smoothstep(ROLLERS_END_OFF_BEACH.x, ROLLERS_END_OFF_BEACH.y, crestPlace.x - islandR(th)), onShore);
float rollerRadius = mix(ROLLER_RADIUS.x, ROLLER_RADIUS.y, ownNumber(ownNow, 2.0) * ownNumber(ownNow, 2.0))
  * (0.75 + 0.5 * ofLife);
rollerRadius *= mix(SOFT_ROLLERS.x * mix(SOFT_STARTS_LOW.x, 1.0, smoothstep(0.0, SOFT_STARTS_LOW.y, crestStage - whiteFrom)),
  1.0, max(clear, landed));
rollerRadius = mix(rollerRadius, mix(FROTH_RADIUS.x, FROTH_RADIUS.y, ownNumber(own, 2.0)), isFroth);
// (where the wave is the wave model's own low bore, its front is the model's)
float modelAhead = (FRONT_LIES.y - partWay) / (FRONT_LIES.y - FRONT_LIES.x);
vec2 isTorn = mix(REEF_WAVE_TORN, SHORE_WAVE_TORN, onShore);
float isWhole = smoothstep(isTorn.x, isTorn.y, waveHeight);
float whiteReaches = clamp(BORE_FOOT * waveHeight, BORE_FOOT_WITHIN.x, BORE_FOOT_WITHIN.y)
  * mix(BORE_STARTS_NARROW, 1.0, smoothstep(BORE_SPREADS.x, BORE_SPREADS.y, howWhite))
  * mix(SMALL_BORE_FOOT_NEARER, 1.0, isWhole);
vec2 onModel = crestPoint + heading * whiteReaches * modelAhead;
vec4 shoreThere = shoreRoundAbout(onModel, th);
float swellThere = waveByShore(onModel, uTime, th, shoreThere, swashIn(th, uTime, shoreThere.z)).x;
float fromEye = length(vec3(crestPoint.x, uSeaLevel, crestPoint.y) - cameraPosition);
float seaLevelThere = swellThere
  + chopAt(onModel, uTime, swellThere, th, shoreThere, fromEye).x * chopOnBreaker(whiteReaches * modelAhead, stoodUp);
float frontHeight = heightOfFront(crestLevel, levels.y, waveHeight);
vec2 rollerPlace = mix(onModel, crestPoint + heading * onFront.x * waveHeight, stoodUp)
  + heading * ROLLER_STANDS_OUT * rollerRadius * waveHeight;
float standsOut = mix(billowsStandOut(th, -onFront.w * waveHeight, heaviness, onShore) + ROLLER_STANDS_OUT * rollerRadius,
  SHORE_FROTH_UP * onShore - FROTH_HANGS * ownNumber(own, 3.0), isFroth);
float rollerHeight = mix(seaLevelThere, crestLevel + (onFront.y - 1.0) * frontHeight, stoodUp) + standsOut * waveHeight;
// (thick only where the water is well white: over a face half turned they were smoke)
float nearlyClear = PUFFS_UNDER_LIP * 4.0 * clear * (1.0 - clear);
float climbed = smoothstep(PUFFS_ON_WHITE.x + nearlyClear, PUFFS_ON_WHITE.y + nearlyClear,
  whiteOnFront(crestStage, partWay, upTheFront, ofSplash, heaviness));
float whereWhole = mix(mix(1.0, TORN_FOOT_THIN, smoothstep(0.15, 0.75, modelAhead)), 1.0, isWhole);
float comeIn = mix(PUFFS_COME_IN.x, mix(PUFFS_COME_IN.y, SHORE_PUFFS_COME_IN, onShore), clear);
float rollerThick = ROLLER_THICK * mix(SOFT_ROLLERS.y, 1.0, max(clear, 0.6 * landed))
  * max(stoodUp * climbed, ofWhiteWater * mix(whereWhole, climbed, stoodUp))
  * smoothstep(0.0, 0.25, ofLife) * (1.0 - smoothstep(0.6, 1.0, ofLife))
  * smoothstep(whiteFrom, whiteFrom + comeIn, crestStage + 2.0 * wavesAgo);
float frothThick = mix(FROTH_THICK.x, FROTH_THICK.y, smoothstep(FROTH_THINS.x, FROTH_THINS.y, crestStage))
  * stoodUp * throwsLip(heaviness)
  * smoothstep(mix(FROTH_COMES.x, SHORE_FROTH_COMES.x, onShore), mix(FROTH_COMES.y, SHORE_FROTH_COMES.y, onShore), crestStage)
  * (1.0 - smoothstep(FROTH_COMES.z, FROTH_COMES.w, crestStage));
rollerThick = mix(rollerThick, frothThick, isFroth);
