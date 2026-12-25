// Fills the picture of how the wave stands all along its crest (crest-state-picture.ts): crest-state.glsl says what lies
// where in it, and works it out.
//
// Needs the defines of breaker-front.glsl and all that it needs, CREST_STATE_DOTS (across) and CREST_STATE_GATHERS.

uniform float uTime;    // seconds on the clock the waves run by
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uWind;    // the wind's strength, 0 (none) to 1 (high)
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)
uniform sampler2D uBreakerShapes;    // the front's cross-sections (breaker-shapes.ts)
uniform sampler2D uBillows;    // the billows of white water (billows-picture.ts)
uniform vec3 uCameraPosition;    // (the picture's own camera stands nowhere)

#include "waves"
#include "crest-place"
#include "breaker-state"
#include "billows"
#include "../shaders/shared/noise"
#include "breaker-front"
#include "crest-state"

void main() {
  float th = directionInCrestState(gl_FragCoord.x / CREST_STATE_DOTS);
  vec2 outwards = vec2(cos(th), sin(th));
  float row = floor(gl_FragCoord.y);
  float ofLevels = mod(row, 2.0);
  float whichWave = floor(row / 2.0);
  float onShore = whichWave == 1.0 ? 1.0 : 0.0;
  float wavesAgo = whichWave == 2.0 ? 1.0 : 0.0;
  gl_FragColor = ofLevels > 0.5 ? levelsWorkedOut(outwards, th, wavesAgo, onShore, uCameraPosition)
    : breakingWorkedOut(outwards, th, wavesAgo, onShore);
}
