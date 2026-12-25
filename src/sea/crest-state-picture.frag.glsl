// Fills the picture of how the wave stands all along its crest (crest-state-picture.ts): crest-state.glsl says what lies
// where in it, and works it out.
//
// Needs the defines of breaker-front.glsl and all that it needs, CREST_STATE_DOTS (across) and CREST_STATE_GATHERS.

uniform float uDrawnFor;    // the moment it is drawn for, in seconds on the clock the waves run by
float uTime;    // that clock, for the wave model: no uniform here, for the stage of the breaking is asked at two moments
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uWind;    // the wind's strength, 0 (none) to 1 (high)
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)
uniform sampler2D uBreakerShapes;    // the front's cross-sections (breaker-shapes-picture.ts)
uniform sampler2D uBillows;    // the billows of white water (billows-picture.ts)
uniform vec3 uCameraPosition;    // (the picture's own camera stands nowhere)

#include "waves"
#include "crest-place"
#include "breaker-state"
#include "billows"
#include "../shaders/shared/noise"
#include "breaker-front"
#include "crest-state"

// How fast the breaking goes on is measured over so long (s).
const float STAGE_MEASURED_OVER = 0.02;

// How much further it goes in a second. (Nothing where the crest that is followed changes from one wave to the next meanwhile.)
float stageGoesOn(vec2 outwards, float th, float wavesAgo, float onShore) {
  float now = breakingWorkedOut(outwards, th, wavesAgo, onShore).x;
  float wave = numberOfWave(outwards, th, onShore);
  uTime = uDrawnFor + STAGE_MEASURED_OVER;
  float then = breakingWorkedOut(outwards, th, wavesAgo, onShore).x;
  float isSameWave = numberOfWave(outwards, th, onShore) == wave ? 1.0 : 0.0;
  uTime = uDrawnFor;
  return isSameWave * (then - now) / STAGE_MEASURED_OVER;
}

void main() {
  uTime = uDrawnFor;
  float th = directionInCrestState(gl_FragCoord.x / CREST_STATE_DOTS);
  vec2 outwards = vec2(cos(th), sin(th));
  float row = floor(gl_FragCoord.y);
  float ofLevels = mod(row, 2.0);
  float whichWave = floor(row / 2.0);
  float onShore = whichWave == 1.0 ? 1.0 : 0.0;
  float wavesAgo = whichWave == 2.0 ? 1.0 : 0.0;
  gl_FragColor = ofLevels > 0.5
    ? levelsWorkedOut(outwards, th, wavesAgo, onShore, uCameraPosition)
      + vec4(0.0, 0.0, 0.0, stageGoesOn(outwards, th, wavesAgo, onShore))
    : breakingWorkedOut(outwards, th, wavesAgo, onShore);
}
