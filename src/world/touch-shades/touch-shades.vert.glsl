// The shade a thing lays on the ground where it touches it (touch-shades.ts), from a sheet of the models' shades
// seen from above. A card of it lies on the ground under each thing.

uniform vec3 uCameraPosition;

varying vec2 vOnSheet;
varying float vSeen;   // 1 near the eye, 0 where it is no longer drawn

void main() {
  vOnSheet = uv;
  vSeen = 1.0 - smoothstep(SEEN_WITHIN.x, SEEN_WITHIN.y, distance(position, uCameraPosition));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
