// What is the same for all the rows of a column of the breaker's mesh, and for the puffs of the cloud over it: how the wave
// breaks there, and how high the sea stands at its crest and at the foot of its front. Each of its thousands of corners
// once asked the wave model for that, two fifths of all it asked. Now it is worked out once a frame, for directions round the
// atoll, in a small picture (crest-state-picture.ts), and they read it there; where the graphics card cannot draw
// such a picture (CREST_STATE_FROM_PICTURE is not defined) each still works it out for itself.
//
// Needs waves.glsl, crest-place.glsl, breaker-state.glsl and breaker-front.glsl, with all that those need, and
// CREST_STATE_GATHERS, which crest-state-picture.ts gives out.
// RULES (docs/DEVICE_NOTES.md) as for waves.glsl.

// ---- Where in the picture ----

// Across it lie the directions from the atoll's centre, all the way round, from the one opposite the eye by the one abreast
// of it, in the middle, to the same again: closest together in the middle, and further apart with distance from it.
// Down it lie two rows for each of three waves: the one on the reef, the one on the shore, and the reef's before that.

const float CREST_STATE_ROWS = 6.0;
const float CREST_STATE_EDGE = sqrt(1.0 + 0.5 * CREST_STATE_GATHERS) - 1.0;

uniform float uCrestStateCentre;    // the direction abreast of the eye

float acrossCrestState(float th) {
  float turned = fract((th - uCrestStateCentre) / FULL_TURN + 0.5) - 0.5;
  return 0.5 + 0.5 * sign(turned) * (sqrt(1.0 + CREST_STATE_GATHERS * abs(turned)) - 1.0) / CREST_STATE_EDGE;
}

// (between half a turn back and half a turn on, as `atan` gives it: some of the waves' numbers go by it)
float directionInCrestState(float across) {
  float fromMiddle = 2.0 * across - 1.0;
  float reached = 1.0 + abs(fromMiddle) * CREST_STATE_EDGE;
  float turned = sign(fromMiddle) * (reached * reached - 1.0) / CREST_STATE_GATHERS;
  return (fract(uCrestStateCentre / FULL_TURN + turned + 0.5) - 0.5) * FULL_TURN;
}

float crestStateRow(float wavesAgo, float onShore, float ofLevels) {
  return 2.0 * mix(onShore, 2.0, wavesAgo) + ofLevels;
}

// ---- What it holds ----

// How the wave breaks at its crest: breakingAt's four numbers.
vec4 breakingWorkedOut(vec2 outwards, float th, float wavesAgo, float onShore) {
  return breakingAt(outwards * crestOfWave(outwards, th, wavesAgo, onShore).x, uTime, onShore);
}

// (how high the sea stands at its crest; how high at the foot of its front; how far the main swell's wave has turned white
// at its crest, 0 to 1; nothing: there the picture holds how much further its breaking goes in a second). In metres above
// the still sea, with the wind's chop, for an eye at `eye`.
vec4 levelsWorkedOut(vec2 outwards, float th, float wavesAgo, float onShore, vec3 eye) {
  vec4 crestPlace = crestOfWave(outwards, th, wavesAgo, onShore);
  float held = (1.0 - wavesAgo) * crestPlaceAt(outwards, th, onShore).w;
  vec2 crestPoint = outwards * crestPlace.x;
  vec4 breaking = breakingAt(crestPoint, uTime, onShore);
  float alongCrest = alongTheCrest(outwards, th, wavesAgo, onShore);
  float heaviness = heavinessHere(breaking.w, crestPlace.yz);
  float crestStage = stageOfLip(breaking.x, alongCrest, heaviness);
  float waveHeight = max(breaking.z, 0.1);
  float stoodUp = standsAsBreaker(crestStage) * breaking.y * smoothstep(HELD_TO_STAND.x, HELD_TO_STAND.y, held);
  float foot = footOfFront(alongCrest, crestStage, heaviness, waveHeight, landedAt(crestStage, heaviness) * stoodUp);
  float fromEye = length(vec3(crestPoint.x, uSeaLevel, crestPoint.y) - eye);

  vec4 shoreAtCrest = shoreRoundAbout(crestPoint, th);
  vec2 swash = swashIn(th, uTime, shoreAtCrest.z);
  vec4 seaAtCrest = waveByShore(crestPoint, uTime, th, shoreAtCrest, swash);
  float crestLevel = seaAtCrest.x
    + chopAt(crestPoint, uTime, seaAtCrest.x, th, shoreAtCrest, fromEye).x * chopOnBreaker(0.0, stoodUp);
  vec2 footPoint = crestPoint - outwards * foot;
  vec4 shoreAtFoot = shoreRoundAbout(footPoint, th);
  float swellAtFoot = waveByShore(footPoint, uTime, th, shoreAtFoot, swash).x;
  float footLevel = swellAtFoot
    + chopAt(footPoint, uTime, swellAtFoot, th, shoreAtFoot, fromEye).x * chopOnBreaker(foot, stoodUp);
  return vec4(crestLevel, footLevel, mainTurnedWhite(seaAtCrest.y), 0.0);
}

// ---- Asked of it ----

#ifdef CREST_STATE_FROM_PICTURE
uniform sampler2D uCrestState;
uniform float uCrestStateLate;    // how long after the moment the picture was drawn for this frame is (s)
vec4 readCrestState(float th, float row) {
  return texture2D(uCrestState, vec2(acrossCrestState(th), (row + 0.5) / CREST_STATE_ROWS));
}
vec4 breakingOfCrest(vec2 outwards, float th, float wavesAgo, float onShore) {
  return readCrestState(th, crestStateRow(wavesAgo, onShore, 0.0));
}
vec4 levelsOfCrest(vec2 outwards, float th, float wavesAgo, float onShore) {
  return readCrestState(th, crestStateRow(wavesAgo, onShore, 1.0));
}
// The stage of its breaking, at this frame's moment. (On the shore a lip falls in a third of a second: by the picture's moment,
// the puffs of the cloud shook wherever the frames came unevenly.)
float stageOfCrest(vec4 breaking, vec4 levels) {
  return breaking.x + levels.w * uCrestStateLate;
}
#else
vec4 breakingOfCrest(vec2 outwards, float th, float wavesAgo, float onShore) {
  return breakingWorkedOut(outwards, th, wavesAgo, onShore);
}
vec4 levelsOfCrest(vec2 outwards, float th, float wavesAgo, float onShore) {
  return levelsWorkedOut(outwards, th, wavesAgo, onShore, cameraPosition);
}
float stageOfCrest(vec4 breaking, vec4 levels) {
  return breaking.x;
}
#endif
