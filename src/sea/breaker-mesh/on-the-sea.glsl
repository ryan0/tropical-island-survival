// This row on the wave model's own surface: where it lies with the breaker flat, and the sea there.
//
// Goes by the wave at its crest (breaker.vert.glsl). Sets foot, how far ahead of the crest the front's foot lies, and
// leavesOver, over how much of the strip the front leaves the surface; ahead, how far ahead of the crest this row lies, in
// metres, and atRest, where; along, the level way along the reef; shore, sea, seaOutwards and seaAlong, the wave model
// there and a step to either side; chop; and seaLevelHere, seaRisesOutwards and seaRisesAlong.

// The front leaves the surface over this much of the strip, from its foot.
const float LEAVES_OVER = 0.10;
// But white water stands up out of the sea with a blunt foot: over so little, which is one row of the mesh.
const float WHITE_LEAVES_OVER = 0.01;

float foot = footOfFront(alongCrest, crestStage, heaviness, waveHeight, landed * stoodUp);
float leavesOver = mix(LEAVES_OVER, WHITE_LEAVES_OVER, landed);
float ahead = liesAhead(partWay, waveHeight, foot, onShore);
vec2 atRest = crestPoint - outwards * ahead;
vec4 shore = shoreRoundAbout(atRest, th);
vec2 swash = swashIn(th, uTime, shore.z);
vec4 sea = waveByShore(atRest, uTime, th, shore, swash);
vec4 seaOutwards = waveByShore(atRest + outwards * SLOPE_STEP, uTime, th, shoreFurtherOut(shore, SLOPE_STEP), swash);
vec2 along = vec2(-outwards.y, outwards.x);
vec4 seaAlong = waveByShore(atRest + along * SLOPE_STEP, uTime, th, shore, swash);
float fromEye = length(vec3(crestPoint.x, uSeaLevel, crestPoint.y) - cameraPosition);
vec3 chop = chopAt(atRest, uTime, sea.x, th, shore, fromEye) * chopOnBreaker(ahead, stoodUp);
float seaLevelHere = sea.x + chop.x;
float seaRisesOutwards = (seaOutwards.x - sea.x) / SLOPE_STEP + dot(chop.yz, outwards);
float seaRisesAlong = (seaAlong.x - sea.x) / SLOPE_STEP + dot(chop.yz, along);
