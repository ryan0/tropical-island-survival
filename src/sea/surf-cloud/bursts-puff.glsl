// The burst's puffs: thrown up once, each at its own moment after the lip lands; and those of them that are, instead, the
// mist off the crest.
//
// Goes by the wave at its crest (surf-cloud.vert.glsl) and breaker-front.glsl. Sets burstPlace (x and z), burstHeight over
// the still sea, burstRadius in wave heights, burstThick, ageOfBurst (0 to 1), isMist, and footLevel, the height of the
// water at the wave's foot.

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
// (On the shore, where the eye is a few strides from it and a stage is over sooner, from less and for longer: the first of
// each landing was there from one frame to the next, a metre wide.)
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
const float SOFT_WAVES_MIST = 0.5;
// (A wave as high as a knee has next to none: there it was patches of dots over the clear water behind.)
const float SHORE_MIST = 0.25;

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
float burstAhead = mix(lipLands.x + BURST_BEYOND_LIP, BURST_DRIFTS_TO, ageOfBurst)
  + BURST_SCATTERS * (ownNumber(own, 6.0) - 0.5);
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
float mistThick = MIST_THICK * mix(1.0, SHORE_MIST, onShore) * breaking.y * isHeld
  * mix(SOFT_WAVES_MIST, 1.0, throwsLip(heaviness))
  * smoothstep(0.0, 0.08, ofMistsLife) * (1.0 - smoothstep(0.35, 1.0, ofMistsLife)) * mix(0.35, 1.5, ownNumber(own, 13.0));
burstPlace = mix(burstPlace, mistPlace, isMist);
burstHeight = mix(burstHeight, mistHeight, isMist);
burstRadius = mix(burstRadius, mistRadius, isMist);
burstThick = mix(burstThick, mistThick, isMist);
ageOfBurst = mix(ageOfBurst, ofMistsLife, isMist);
