// The ground's height, as the picture of it has it, and beside that how near each spot is to the edge of the nearest of the
// biggest things standing in the surf (surf-obstacles.ts): 1 at its edge, 0 where the foam round it ends, and on in the
// same way within it and beyond, so that between two dots of the picture it is as straight a line as on the sea.

uniform sampler2D uFloorHeight;
uniform vec3 uObstacles[OBSTACLES];    // x, z, radius

// Nowhere near any.
const float FAR_OFF = -100.0;

void main() {
  vec2 inPicture = gl_FragCoord.xy / FLOOR_HEIGHT_SIZE;
  vec2 xz = (inPicture - 0.5) * FLOOR_HEIGHT_SPAN;
  float near = FAR_OFF;
  for (int i = 0; i < OBSTACLES; i++) {
    vec3 obstacle = uObstacles[i];
    if (obstacle.z <= 0.0) continue;
    float reach = OBSTACLE_FOAM_REACH + OBSTACLE_FOAM_REACH_BY_RADIUS * obstacle.z;
    near = max(near, 1.0 - (distance(xz, obstacle.xy) - obstacle.z) / reach);
  }
  gl_FragColor = vec4(texture2D(uFloorHeight, inPicture).r, near, 0.0, 1.0);
}
