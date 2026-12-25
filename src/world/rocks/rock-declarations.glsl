// Declarations for the rock colouring, put in front of three.js's Lambert fragment shader by rock-material.ts.
// rock-colour.glsl also needs the defines ROCK_SCALE, ROCK_RELIEF, ROCK_PIT, ROCK_BARE, ROCK_BLEACH, ROCK_BARNACLE
// and CORAL_ROCK_STEEPEST:
// one set for each kind of rock, written by rock-material.ts; and, for a rock that lies in beds, ROCK_BEDS_APART (m).

#include "../../shaders/shared/seatint"

// a metre of old coral rock (coral-rock-picture.ts): red how light, green how high, blue and alpha its slopes
uniform sampler2D uCoralRock;

// where the point is in the world, and which way the surface faces there
varying vec3 vSurfacePosition;
varying vec3 vSurfaceNormal;
// how high it is over the sand
varying float vOverSand;
