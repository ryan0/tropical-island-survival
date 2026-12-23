// The shade a thing lays on the ground where it touches it (touch-shades.ts), from a sheet of the models' shades
// seen from above. A card of it lies on the ground under each thing.

uniform vec3 uCameraPosition;
uniform sampler2D uTreeCover;

varying vec2 vOnSheet;
varying float vStrength;   // 1 on open ground near the eye, 0 where it is no longer drawn

void main() {
  vOnSheet = uv;
  float seen = 1.0 - smoothstep(SEEN_WITHIN.x, SEEN_WITHIN.y, distance(position, uCameraPosition));
  // (Under the trees the ground is dark already, and little sky is left for a thing to hide: in full, a trunk stood in a
  // black ring.)
  float deepShade = texture2D(uTreeCover, position.xz / TREE_COVER_SPAN + 0.5).b;
  vStrength = seen * mix(1.0, SHARE_IN_DEEP_SHADE, deepShade);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
