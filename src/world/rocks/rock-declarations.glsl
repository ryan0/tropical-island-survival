// Declarations for the rock colouring, put in front of three.js's Lambert fragment shader by rock-material.ts.
// rock-colour.glsl also needs the define CORAL_ROCK_STEEPEST; and, for a rock that lies in beds, ROCK_BEDS_APART (m).

// one kind of rock's surface (rocks-config.ts)
uniform float uRockScale;
uniform float uRockRelief;
uniform float uRockPit;
uniform float uRockBare;
uniform float uRockBleach;
uniform float uRockBarnacle;

#include "../../shaders/shared/seatint"

// a metre of old coral rock (coral-rock-picture.ts): red how light, green how high, blue and alpha its slopes
uniform sampler2D uCoralRock;

// where the point is in the world, and which way the surface faces there
varying vec3 vSurfacePosition;
varying vec3 vSurfaceNormal;
// how high it is over the sand
varying float vOverSand;
