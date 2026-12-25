// What is written is multiplied with the ground already drawn there: 1 leaves it as it is.

uniform sampler2D uShades;
uniform float uDaylight;

varying vec2 vOnSheet;
varying float vStrength;

#include "../../shaders/shared/on-the-screen"

void main() {
  float shade = texture2D(uShades, vOnSheet).r * vStrength * mix(SHARE_BY_NIGHT, 1.0, uDaylight);
  gl_FragColor = vec4(multipliedOnTheScreen(mix(vec3(1.0), IN_FULL_SHADE, shade)), 1.0);
}
