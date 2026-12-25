// The cloud of white water a breaking wave throws up: soft puffs that face the eye, over the breaker's own mesh
// (breaker.vert.glsl), which is the solid water under them. Water beaten to spray has no skin: seen by its mesh alone it
// was a folded cloth.
//
// Every puff is placed by the wave model at its own stretch of the crest, from the stage of the wave's breaking there and
// its height, and by nothing that is kept from frame to frame: so the cloud goes with any wave, of any size and from any
// side, and a stopped clock stops it. There are two kinds (`aPuff.z`, below and above BURSTS_FROM):
//   the roller's   lie on the front of the white water for as long as it runs, and tumble down it, one after another
//   the burst's    are thrown up where the lip lands, once, rise in an arc and sink back; and some of them, instead, come
//                  off the crest as it goes over, a mist that the wave runs out from under and leaves behind it
// (Until the lip lands there is no roller, and its puffs are the froth that hangs along the lip's edge.)
// The breaker's mesh lets its wave go to follow the next one, while its white water still runs in. So there are the
// roller's puffs twice, for the wave at the reef and for the one before it (from EARLIER_WAVES_FROM up): as the one
// becomes the other each puff of the first is where its twin of the second takes over.
//
// position: (x, z) is the unit vector outwards from the atoll's centre, y whether the wave breaks on the reef (0) or on
// the sand (1: crest-place.glsl). aPuff: (the corner's place on the
// puff, -1 to 1 across and up; the puff's number, evenly from 0 to 1 over its kind, the bursts' one more; a number of
// its own, 0 to 1).
// Needs what breaker.vert.glsl needs of the wave (waves, crest-place, breaker-state, breaker-front).
// Read docs/DEVICE_NOTES.md first: no function here has out or inout parameters, there are no loops, and nothing
// branches once the position is put together.
attribute vec4 aPuff;

uniform float uTime;
uniform float uSeaLevel;
uniform float uDebugMode;
uniform float uWind;    // the wind's strength, 0 (none) to 1 (high)
uniform sampler2D uBreakerShapes;
uniform sampler2D uBillows;
uniform vec3 uSunDirection;
uniform float uNight;

varying vec2 vOnPicture;    // where in the picture of puffs
varying vec4 vPuff;    // (how thick it is, 0 to 1; how far it has come apart, 0 to 1; how little the wave shades itself, 0
                       // to 1; how far it is drops alone, drawn out along the crest: the froth on a falling lip's edge and the
                       // mist off the crest, 0 to 1)
varying vec4 vLitFrom;    // the shares of its light that come from above, the right, the left and the eye's side
varying float vSunBehind;    // how far a low sun stands behind it, 0 to 1
varying float vHeightsUp;    // how far over the water at its foot, in the wave's heights

#include "waves"
#include "crest-place"
#include "breaker-state"
#include "billows"
#include "white-water-light"
#include "../shaders/shared/noise"
#include "breaker-front"

const float BURSTS_FROM = 1.5;
const float EARLIER_WAVES_FROM = 3.5;
// A roller's puff lives so many seconds, and moves down the front over this much of its path; the first and the last
// places on the path where one starts (FRONT_LIES has where the front begins and ends).
const float ROLLER_SECONDS = 1.5;
const float ROLLER_TUMBLES = 0.16;
// (Many of them at the very crest: it was a ruled line between the bursts.)
const vec2 ROLLERS_START = vec2(0.13, 1.60);
// (Lower on the shore. One stands beside those waves and looks along them, and what shows is the near edge of the white: bare,
// it was cut out with a knife.)
const float SHORE_ROLLERS_START_TO = 0.90;
// Its radius, in wave heights, from one puff to the next; and how far it stands out of the front, in radii.
const vec2 ROLLER_RADIUS = vec2(0.38, 0.85);
// (thinner than a burst's: it blurs the water it lies on)
const float ROLLER_THICK = 0.8;
const float ROLLER_STANDS_OUT = 0.22;
// Where the wave is a low bore, they stand on it as far ahead of its crest as its white does, which the water's shader draws (so
// many wave heights, but within these, in metres; and drawn in, as the bore dies, to such a share of it, between these
// whitenesses: BORE_FOOT, BORE_FOOT_WITHIN, BORE_STARTS_NARROW and BORE_SPREADS in water.frag.glsl). (With no limit those at the
// foot of a big one stood a metre beyond it, a row of pale pads on clear water.)
const float WHITE_FOOT = 2.1;
const vec2 WHITE_FOOT_WITHIN = vec2(0.6, 1.9);
const float WHITE_DRAWN_IN_TO = 0.28;
const vec2 WHITE_DRAWS_IN = vec2(0.30, 0.95);
// A bore lower than the first of these is torn, and one as high as the second whole (metres: SHORE_WAVE_TORN and REEF_WAVE_TORN there). A torn one's
// white reaches so much less far, and its foot is open water: its puffs are thinner towards it, down to this share.
const vec2 BORE_IS_TORN = vec2(0.35, 0.80);
const vec2 REEF_BORE_IS_TORN = vec2(0.12, 0.42);
const float TORN_FOOT_NEARER = 0.7;
const float TORN_FOOT_THIN = 0.12;
// The cloud stands in bursts, so many metres along the crest and so many wave heights up, that change so many times a
// second: in their shade and in their light a puff has so much of its own light.
const vec2 BURSTS_ACROSS = vec2(1.3, 0.34);
const float BURSTS_CHANGE = 0.5;
const vec2 BURSTS_LIT = vec2(0.22, 1.80);
// (evener on the shore: a puff there in a big wave's shade was a bruise on clear water)
const vec2 SHORE_BURSTS_LIT = vec2(0.75, 1.40);
// The froth on the lip's edge: how large, in wave heights, from one puff to the next, and no less than this (metres); how
// thick; so far back along the lip at most; how far it hangs under it, in wave heights; between which moments it comes,
// and goes (the lip lands at 1).
const vec2 FROTH_RADIUS = vec2(0.035, 0.075);
const float FROTH_AT_LEAST = 0.05;
const vec2 FROTH_THICK = vec2(0.68, 0.28);
const float FROTH_BACK = 0.05;
const float FROTH_HANGS = 0.02;
// (and so many times as wide as high)
const float FROTH_WIDE = 2.6;
// (On the shore, where the lip is a hand thick and the eye a stride from it, a little lower and wider by these, and so many
// wave heights further up: smaller than on the reef, they show where they lie, and hung as white dashes under its edge.)
const float SHORE_FROTH_LOWER = 0.85;
const float SHORE_FROTH_WIDER = 1.25;
const float SHORE_FROTH_UP = 0.035;
// (thick at first and thin later, between these moments: the sheet has a bright edge of its own by then)
const vec2 FROTH_THINS = vec2(0.35, 0.75);
const vec4 FROTH_COMES = vec4(0.04, 0.34, 0.94, 1.0);
// (on the shore later: there a wave goes over within a stride of where it still stands, and wide low froth on a lip not yet
// thrown stuck out past its end as a comb)
const vec2 SHORE_FROTH_COMES = vec2(0.30, 0.60);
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
// (On the shore those of a lip that falls clear take so long: a stage is over sooner there, and six hundredths of one was a frame.)
const float SHORE_PUFFS_COME_IN = 0.26;
// They stand where the front is this white, and are whole where it is so white. (Under a lip that is not quite clear of
// the face, only where it is whiter by so much: as smoke they hung in its shade.)
const vec2 PUFFS_ON_WHITE = vec2(0.08, 0.40);
const float PUFFS_UNDER_LIP = 0.40;
// And they stand on white water alone: from where the wave is this white to where it is so much so. (As a bore dies the
// water's shader draws it in to a line and then not at all, BORE_WHITE_FROM and BORE_SPREADS in water.frag.glsl: puffs
// that only thinned with it were left hanging before it, a ladder of white bars on clear water.)
const vec2 ROLLERS_STAND_ON_WHITE = vec2(0.50, 0.95);
// On a low bore they are no narrower than this many metres either side, or there would be gaps between them.
const vec2 ROLLERS_WIDE_AT_LEAST = vec2(0.75, 0.40);
// (nor lower than so many; both on the reef, and on the shore)
const vec2 ROLLERS_HIGH_AT_LEAST = vec2(0.20, 0.11);
// Far off few of them are drawn (cloudLevels in sea-config.ts), and each stood by itself on the white water's edge, like
// trees on a hill: between so many metres from the eye they come to lie so much lower, so many times as wide, and with
// their middles so much further down, in their own radii. A few then make one uneven edge: most of them low and very
// wide, and one here and there higher and less so. (All alike, the edge was a ribbon's.)
const vec2 ROLLERS_FAR = vec2(45.0, 110.0);
const vec2 FAR_ROLLERS_LOW = vec2(0.50, 0.95);
const vec2 FAR_ROLLERS_WIDE = vec2(5.0, 2.4);
const float FAR_ROLLERS_SINK = 0.40;
// As a wave runs up the sand they go, between so many metres off the beach. (Standing to the last, they were a rope of tufts
// along the water's edge.)
const vec2 ROLLERS_END_OFF_BEACH = vec2(0.6, 3.0);
// A wave this low is too thin to stand in its own shade, and one this high does.
const vec2 SHADES_ITSELF_FROM = vec2(0.4, 1.3);
// The burst: thrown up between these stages of the wave's breaking (a stage after the landing is 1.2 s), it goes up at
// such a speed and is pulled back so hard, both in wave heights and stages: the arc the footage has, a second and a
// half up. Some of it goes higher than the rest.
const vec2 BURST_THROWN = vec2(0.92, 1.18);
const float BURST_LASTS = 2.3;
const vec2 BURST_RISES = vec2(0.70, 1.50);
const float BURST_FALLS = 0.62;
// A wave that just plunges throws it so much as high, and the heaviest so much.
const vec2 BURST_BY_WEIGHT = vec2(0.70, 1.25);
// It is thrown higher here than there, by these shares, in clumps so many metres along the crest.
// And those clumps are themselves high in a few places and low for long stretches between: every one as high as the next,
// they were a clipped hedge.
const vec2 BURST_CLUMPS = vec2(0.35, 1.60);
const float CLUMPS_ACROSS = 5.0;
const float CLUMPS_STAND_APART = 23.0;
const vec2 BURST_RADIUS = vec2(0.30, 0.74);
// It swells to that from this share of it, over so much of a stage: whole at once, the first of it was a ball.
const vec2 BURST_SWELLS = vec2(0.6, 0.20);
// (On the shore, where the eye is a few strides from it and a stage is over sooner, from less and for longer: the first of each
// landing was there from one frame to the next, a metre wide.)
const vec2 SHORE_BURST_SWELLS = vec2(0.22, 0.45);
// It starts so far beyond where the lip's tip lands, and drifts back to so far ahead of the crest, in wave heights. (Every
// wave's from one place, far out, a small lip's hung as mist over clear water.)
const float BURST_BEYOND_LIP = 0.15;
const float BURST_DRIFTS_TO = 0.45;
const float BURST_SCATTERS = 0.35;
// And the wind takes it: a high one carries it so many metres downwind within a stage, and four times as far in two.
const float BURST_BLOWN = 2.6;
// On the shore each is over when it has fallen back, within so many wave heights. (On the reef there is a mass of white water
// for it to lie in. Here the wave ran on and left them standing on the clear wash behind it, tufts of white grass.)
const float SHORE_BURST_FALLEN = 0.10;
// So many of the burst's puffs are the mist off the crest. Each leaves it at a moment of its own between these stages of
// the breaking, a little of it before the wave goes over, and lasts so many. It is left behind at so many metres for each
// stage, goes up by so much at first, in wave heights for each stage, and is pulled back so hard; it is so large when it
// leaves and at its last, in wave heights; so thick; and a wave that throws no lip has so much of it.
const float BURST_IS_MIST = 0.45;
const vec2 MIST_LEAVES = vec2(-0.22, 1.90);
const float MIST_LASTS = 1.35;
const vec2 MIST_LEFT_BEHIND = vec2(0.3, 2.6);
const vec2 MIST_RISES = vec2(-0.05, 0.40);
const float MIST_FALLS = 0.30;
const vec2 MIST_RADIUS = vec2(0.10, 0.50);
const float MIST_THICK = 0.11;
// (a veil along the crest: so many times as wide as high)
const float MIST_WIDE = 3.4;
const float MIST_IS_DROPS = 0.8;
const float SOFT_WAVES_MIST = 0.5;
// (A wave as high as a knee has next to none: there it was patches of dots over the clear water behind.)
const float SHORE_MIST = 0.25;
// The picture (surf-puffs.ts): so many puffs side by side, the first of them billows, the rest thrown up from a point at
// their foot. So many of the burst's puffs are of those.
const float PUFFS_IN_PICTURE = 8.0;
const float BILLOWS_IN_PICTURE = 5.0;
// (nearly all: a billow over the crest, with the sky behind it, was a round dome.)
const float BURST_IS_THROWN = 0.9;
// Those are jets: so many times as wide as high.
const float JETS_WIDE = 0.62;
// The most a puff is turned either way: its picture has the light in it, and light comes from above.
const float PUFFS_TURN = 0.45;
// The sky's light beside the sun's.
const vec4 SKY_LIGHTS_FROM = vec4(0.45, 0.10, 0.10, 0.25);
// Near the eye a puff is gone: one an arm's length away is a wall.
const vec2 PUFFS_FADE = vec2(1.5, 6.0);
// (the small ones on the shore, so much nearer)
const float SHORE_PUFFS_NEARER = 0.4;

// One of a puff's own numbers, 0 to 1, from the one it was given.
float ownNumber(float own, float which) {
  return fract(own * (7.13 + 11.31 * which) + 0.37 * which);
}

void main() {
  vec2 outwards = position.xz;
  float th = atan(outwards.y, outwards.x);
  float onShore = position.y;
  float wavesAgo = step(EARLIER_WAVES_FROM, aPuff.z);
  float isBurst = step(BURSTS_FROM, aPuff.z) - wavesAgo;
  float number = aPuff.z - 2.0 * isBurst - 4.0 * wavesAgo;
  float own = aPuff.w;

  vec4 crestPlace = crestOfWave(outwards, th, wavesAgo, onShore);
  float held = (1.0 - wavesAgo) * crestPlaceAt(outwards, th, onShore).w;
  vec2 heading = crestPlace.yz;
  vec2 crestPoint = outwards * crestPlace.x;
  vec4 breaking = breakingAt(crestPoint, uTime, onShore);
  float smaller = 1.0 / mix(1.0, SHORE_WAVE_SMALLER, onShore);
  float alongCrest = alongTheCrest(outwards, th, wavesAgo, onShore);
  float heaviness = heavinessHere(breaking.w, heading);
  float clear = fallsClear(heaviness);
  // (as the mesh has it, which breaks a little sooner here than there: by the whole wave's stage the burst was before the lip)
  float crestStage = stageOfLip(breaking.x, alongCrest, heaviness);
  float waveHeight = max(breaking.z, 0.1);
  float isHeld = smoothstep(HELD_TO_STAND.x, HELD_TO_STAND.y, held);
  float stoodUp = standsAsBreaker(crestStage) * breaking.y * isHeld;
  float landed = landedAt(crestStage, heaviness);
  vec4 shoreAtCrest = shoreRoundAbout(crestPoint, th);
  vec2 swash = swashIn(th, uTime, shoreAtCrest.z);
  float fromEye = length(vec3(crestPoint.x, uSeaLevel, crestPoint.y) - cameraPosition);
  float swellAtCrest = waveByShore(crestPoint, uTime, th, shoreAtCrest, swash).x;
  float crestLevel = swellAtCrest
    + chopAt(crestPoint, uTime, swellAtCrest, th, shoreAtCrest, fromEye).x * chopOnBreaker(0.0, stoodUp);

  // A roller's puff: on the front, a little further down it at each moment of its life.
  float lifeNow = uTime / ROLLER_SECONDS + own;
  float ofLife = fract(lifeNow);
  float ownNow = fract(own + 0.618 * floor(lifeNow));
  // (as many low as high: at its top they hide the solid water's edge, at its foot the line where it meets the sea)
  float startsAt = mix(ROLLERS_START.x, mix(ROLLERS_START.y, SHORE_ROLLERS_START_TO, onShore), max(number, 1e-3) + 0.12 * (ownNumber(ownNow, 1.0) - 0.5));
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
  float howWhite = mix(whiteWaterAt(brokenAt(crestStage), waveHeight, depthThere), shoreWaveIsWhite(crestStage, MAIN_SWELL_CAN_PLUNGE), onShore);
  float ofWhiteWater = howWhite * smoothstep(ROLLERS_STAND_ON_WHITE.x, ROLLERS_STAND_ON_WHITE.y, howWhite)
    * smoothstep(ROLLERS_FROM.x, ROLLERS_FROM.y, waveHeight) * crestPlace.w
    * mix(1.0, smoothstep(ROLLERS_END_OFF_BEACH.x, ROLLERS_END_OFF_BEACH.y, crestPlace.x - islandR(th)), onShore);
  float rollerRadius = mix(ROLLER_RADIUS.x, ROLLER_RADIUS.y, ownNumber(ownNow, 2.0) * ownNumber(ownNow, 2.0)) * (0.75 + 0.5 * ofLife);
  rollerRadius *= mix(SOFT_ROLLERS.x * mix(SOFT_STARTS_LOW.x, 1.0, smoothstep(0.0, SOFT_STARTS_LOW.y, crestStage - whiteFrom)),
    1.0, max(clear, landed));
  rollerRadius = mix(rollerRadius, mix(FROTH_RADIUS.x, FROTH_RADIUS.y, ownNumber(own, 2.0)), isFroth);
  // (where the wave is the wave model's own low bore, its front is the model's)
  float modelAhead = (FRONT_LIES.y - partWay) / (FRONT_LIES.y - FRONT_LIES.x);
  vec2 isTorn = mix(REEF_BORE_IS_TORN, BORE_IS_TORN, onShore);
  float isWhole = smoothstep(isTorn.x, isTorn.y, waveHeight);
  float whiteReaches = clamp(WHITE_FOOT * waveHeight, WHITE_FOOT_WITHIN.x, WHITE_FOOT_WITHIN.y)
    * mix(WHITE_DRAWN_IN_TO, 1.0, smoothstep(WHITE_DRAWS_IN.x, WHITE_DRAWS_IN.y, howWhite)) * mix(TORN_FOOT_NEARER, 1.0, isWhole);
  vec2 onModel = crestPoint + heading * whiteReaches * modelAhead;
  // (the sea's level under the puff; or, once the wave stands as a breaker, at the foot of its front)
  float seaAhead = mix(whiteReaches * modelAhead, footOfFront(alongCrest, crestStage, heaviness, waveHeight, landed * stoodUp), stoodUp);
  vec2 seaPoint = crestPoint + heading * seaAhead;
  vec4 shoreThere = shoreRoundAbout(seaPoint, th);
  float swellThere = waveByShore(seaPoint, uTime, th, shoreThere, swash).x;
  float seaLevelThere = swellThere + chopAt(seaPoint, uTime, swellThere, th, shoreThere, fromEye).x * chopOnBreaker(seaAhead, stoodUp);
  float frontHeight = heightOfFront(crestLevel, seaLevelThere, waveHeight);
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
  float rollerThick = ROLLER_THICK * mix(SOFT_ROLLERS.y, 1.0, max(clear, 0.6 * landed)) * max(stoodUp * climbed, ofWhiteWater * mix(whereWhole, climbed, stoodUp)) * smoothstep(0.0, 0.25, ofLife)
    * (1.0 - smoothstep(0.6, 1.0, ofLife)) * smoothstep(whiteFrom, whiteFrom + mix(PUFFS_COME_IN.x, mix(PUFFS_COME_IN.y, SHORE_PUFFS_COME_IN, onShore), clear), crestStage + 2.0 * wavesAgo);
  float frothThick = mix(FROTH_THICK.x, FROTH_THICK.y, smoothstep(FROTH_THINS.x, FROTH_THINS.y, crestStage)) * stoodUp * throwsLip(heaviness)
    * smoothstep(mix(FROTH_COMES.x, SHORE_FROTH_COMES.x, onShore), mix(FROTH_COMES.y, SHORE_FROTH_COMES.y, onShore), crestStage)
    * (1.0 - smoothstep(FROTH_COMES.z, FROTH_COMES.w, crestStage));
  rollerThick = mix(rollerThick, frothThick, isFroth);

  // The burst's: thrown once, at its own moment after the lip lands.
  float thrownAt = mix(BURST_THROWN.x, BURST_THROWN.y, ownNumber(own, 3.0));
  float since = max(crestStage - thrownAt, 0.0);
  // (more of it goes high than stays low: the roller's puffs lie there)
  float higher = sqrt(ownNumber(own, 4.0));
  float thrownHard = mix(BURST_BY_WEIGHT.x, BURST_BY_WEIGHT.y, smoothstep(0.4, 1.0, heaviness));
  float clump = mix(BURST_CLUMPS.x, BURST_CLUMPS.y, smoothstep(0.25, 0.85, noise(vec2(alongCrest / CLUMPS_ACROSS, 0.5)))
    * smoothstep(0.15, 0.75, noise(vec2(alongCrest / CLUMPS_STAND_APART, 17.5))));
  float upBy = clump * thrownHard * mix(BURST_RISES.x, BURST_RISES.y, higher) * since - BURST_FALLS * since * since;
  float ageOfBurst = clamp(since / BURST_LASTS, 0.0, 1.0);
  float ownSize = ownNumber(own, 5.0);
  vec2 swells = mix(BURST_SWELLS, SHORE_BURST_SWELLS, onShore);
  float burstRadius = mix(BURST_RADIUS.x, BURST_RADIUS.y, sqrt(ageOfBurst)) * (0.55 + 0.75 * ownSize * ownSize)
    * mix(swells.x, 1.0, smoothstep(0.0, swells.y, since));
  vec2 lipLands = frontPoint(LIP_TIP, 1.0, heaviness).xy;
  float burstAhead = mix(lipLands.x + BURST_BEYOND_LIP, BURST_DRIFTS_TO, ageOfBurst) + BURST_SCATTERS * (ownNumber(own, 6.0) - 0.5);
  vec2 burstPlace = crestPoint + heading * burstAhead * waveHeight + WIND_BLOWS * uWind * BURST_BLOWN * smaller * since * since;
  float footLevel = crestLevel - mix(waveHeight, frontHeight, stoodUp);
  float burstHeight = footLevel + (lipLands.y + 0.5 * burstRadius + max(upBy, 0.0)) * waveHeight;
  float burstThick = stoodUp * clear * smoothstep(0.0, 0.10, since) * (1.0 - smoothstep(0.45, 1.0, ageOfBurst))
    * (1.0 - onShore * smoothstep(0.0, SHORE_BURST_FALLEN, -upBy));

  // And the mist off the crest. (In the clumps the burst stands in, and in gusts of its own.)
  float isMist = isBurst * step(ownNumber(own, 12.0), BURST_IS_MIST);
  float ofMistsLife = clamp((crestStage - mix(MIST_LEAVES.x, MIST_LEAVES.y, ownNumber(own, 3.0))) / MIST_LASTS, 0.0, 1.0);
  float mistsAge = ofMistsLife * MIST_LASTS;
  float mistUp = clump * mix(MIST_RISES.x, MIST_RISES.y, higher * higher) * mistsAge - MIST_FALLS * mistsAge * mistsAge;
  float mistRadius = mix(MIST_RADIUS.x, MIST_RADIUS.y, sqrt(ofMistsLife)) * (0.6 + 0.8 * ownSize);
  vec2 mistPlace = crestPoint - heading * mix(MIST_LEFT_BEHIND.x, MIST_LEFT_BEHIND.y, ownNumber(own, 6.0)) * smaller * mistsAge
    + WIND_BLOWS * uWind * BURST_BLOWN * smaller * mistsAge * mistsAge;
  float mistHeight = crestLevel + (mistUp - 0.1 * mistRadius) * waveHeight;
  float mistThick = MIST_THICK * mix(1.0, SHORE_MIST, onShore) * breaking.y * isHeld * mix(SOFT_WAVES_MIST, 1.0, throwsLip(heaviness))
    * smoothstep(0.0, 0.08, ofMistsLife) * (1.0 - smoothstep(0.35, 1.0, ofMistsLife)) * mix(0.35, 1.5, ownNumber(own, 13.0));
  burstPlace = mix(burstPlace, mistPlace, isMist);
  burstHeight = mix(burstHeight, mistHeight, isMist);
  burstRadius = mix(burstRadius, mistRadius, isMist);
  burstThick = mix(burstThick, mistThick, isMist);
  ageOfBurst = mix(ageOfBurst, ofMistsLife, isMist);

  vec2 p = mix(rollerPlace, burstPlace, isBurst);
  float height = mix(rollerHeight, burstHeight, isBurst);
  float radius = max(mix(rollerRadius, burstRadius, isBurst) * waveHeight,
    (1.0 - isBurst) * mix(ofBreak(ROLLERS_HIGH_AT_LEAST, onShore), FROTH_AT_LEAST, isFroth))
    * mix(1.0, SHORE_FROTH_LOWER, isFroth * onShore);
  float farRoller = (1.0 - isBurst) * (1.0 - isFroth) * smoothstep(ROLLERS_FAR.x, ROLLERS_FAR.y, distance(cameraPosition.xz, p));
  float ownFar = ownNumber(ownNow, 3.0);
  ownFar *= ownFar;
  height -= farRoller * FAR_ROLLERS_SINK * radius;
  // (scattered along the crest, too)
  vec2 along = vec2(-heading.y, heading.x);
  p += along * (ownNumber(own, 7.0) - 0.5) * waveHeight * 0.8 * (1.0 - isFroth);

  // The hard limit, as the breaker's own mesh has it.
  vec3 rest = vec3(outwards.x * crestPlace.x, uSeaLevel, outwards.y * crestPlace.x);
  vec3 displacement = vec3(p.x, uSeaLevel + height, p.y) - rest;
  vec3 limited = clamp(displacement, vec3(-20.0, -4.0, -20.0), vec3(20.0, 11.0, 20.0));
  vec3 excess = abs(limited - displacement);
  float isWithinLimit = (excess.x + excess.y + excess.z < 1e-5) ? 1.0 : 0.0;
  vec3 middle = isWithinLimit > 0.5 ? rest + limited : rest;

  float thick = mix(rollerThick, burstThick, isBurst) * isWithinLimit
    * smoothstep(PUFFS_FADE.x, PUFFS_FADE.y, distance(cameraPosition, middle) / mix(1.0, SHORE_PUFFS_NEARER, onShore));
  // (one that cannot be seen is drawn as a point, which costs nothing)
  float size = radius * mix(1.0, mix(FAR_ROLLERS_LOW.x, FAR_ROLLERS_LOW.y, ownFar), farRoller) * step(0.004, thick);
  vec4 inView = viewMatrix * vec4(middle, 1.0);
  // (no two alike: each is turned a little its own way, and half of them are drawn the other way about)
  // (A roller's puff is another at each life. A burst's has but the one: it changed its picture in the air.)
  float ownKind = ownNumber(mix(ownNow, own, isBurst), 8.0);
  float isThrown = isBurst * (1.0 - isMist) * step(ownKind, BURST_IS_THROWN);
  float turned = (ownNumber(own, 9.0) - 0.5) * 2.0 * PUFFS_TURN;
  float mirrored = ownNumber(own, 10.0) < 0.5 ? -1.0 : 1.0;
  vec2 turnedBy = vec2(cos(turned), sin(turned));
  vec2 corner = vec2(aPuff.x * turnedBy.x - aPuff.y * turnedBy.y, aPuff.x * turnedBy.y + aPuff.y * turnedBy.x);
  float wide = max(radius * mix(mix(1.0, MIST_WIDE, isMist), FROTH_WIDE * mix(1.0, SHORE_FROTH_WIDER, onShore), isFroth) * mix(1.0, JETS_WIDE, isThrown), (1.0 - isBurst) * (1.0 - isFroth) * ofBreak(ROLLERS_WIDE_AT_LEAST, onShore) * (0.7 + 0.6 * ownNumber(own, 11.0))) * mix(1.0, mix(FAR_ROLLERS_WIDE.x, FAR_ROLLERS_WIDE.y, ownFar), farRoller) * step(0.004, thick);
  // (It is wide along the crest, whichever way that runs on the screen. Drawn out level, a low bore that came towards the
  // eye, or was seen from above, was combed across with long white strokes. And it is drawn out away from the eye as well as
  // across the view: by the two ways across it alone, mist over a crest that ran off into the distance stood up out of the
  // sea in slanting rows of drops, the more so the further down the eye looked.)
  vec3 crestInView = (viewMatrix * vec4(along.x, 0.0, along.y, 0.0)).xyz;
  float crestSeen = length(crestInView.xy);
  vec2 crestOnScreen = crestSeen > 0.05 ? crestInView.xy / crestSeen : vec2(1.0, 0.0);
  float drawnOutBy = dot(crestOnScreen, corner) * (wide - size);
  vec2 fromMiddle = corner * size + crestInView.xy * drawnOutBy;
  inView.xyz += vec3(fromMiddle, crestInView.z * drawnOutBy);
  gl_Position = projectionMatrix * inView;
  // Drawn over the water it lies on: its depth is tested as if it stood its own radius nearer the eye. (And nearer still
  // by the wave's height; but the mist lies behind the crest, and shows over it, not through it.)
  vec4 nearer = projectionMatrix * vec4(inView.xy, min(inView.z + size + 0.95 * waveHeight * step(1e-4, size) * (1.0 - isMist), -0.1), 1.0);
  gl_Position.z = mix(gl_Position.z, nearer.z / max(nearer.w, 0.1) * gl_Position.w, step(1.0, gl_Position.w));

  float ofKind = fract(ownKind * 7.0 + 0.31);
  float inPicture = isThrown > 0.5
    ? BILLOWS_IN_PICTURE + floor(ofKind * (PUFFS_IN_PICTURE - BILLOWS_IN_PICTURE))
    : floor(ofKind * BILLOWS_IN_PICTURE);
  vOnPicture = vec2((inPicture + 0.5 + 0.49 * mirrored * aPuff.x) / PUFFS_IN_PICTURE, 0.5 + 0.5 * aPuff.y);
  vPuff = vec4(thick, mix(ofLife, ageOfBurst, isBurst),
    max(1.0 - smoothstep(SHADES_ITSELF_FROM.x, SHADES_ITSELF_FROM.y, waveHeight), isFroth), max(isFroth, MIST_IS_DROPS * isMist));
  // The sun as this puff has it, turned and mirrored as it is.
  vec3 sunInView = (viewMatrix * vec4(uSunDirection, 0.0)).xyz;
  vec2 sunOnPuff = vec2((sunInView.x * turnedBy.x + sunInView.y * turnedBy.y) * mirrored,
    sunInView.y * turnedBy.x - sunInView.x * turnedBy.y);
  // (the froth is thin, and has the light from every side)
  vec4 litFrom = SKY_LIGHTS_FROM + max(vec4(sunOnPuff.y, sunOnPuff.x, -sunOnPuff.x, sunInView.z), isFroth);
  vLitFrom = litFrom / dot(litFrom, vec4(1.0));
  vSunBehind = sunIsBehind(middle.xz - cameraPosition.xz, uSunDirection, uNight);
  float cornerHeight = height + fromMiddle.y * viewMatrix[1][1];
  vHeightsUp = (cornerHeight - footLevel) / waveHeight;
  // (Over many puffs together there is light here and shade there, as one burst stands before another: with the puffs'
  // own light alone it was one even mottling. Not the froth on the lip.)
  float burstHere = noise(vec2(alongCrest / BURSTS_ACROSS.x, vHeightsUp / BURSTS_ACROSS.y - uTime * BURSTS_CHANGE));
  vec2 burstsLit = mix(BURSTS_LIT, SHORE_BURSTS_LIT, onShore);
  vLitFrom *= mix(mix(burstsLit.x, burstsLit.y, smoothstep(0.25, 0.75, burstHere)), 1.0, isFroth);
}
