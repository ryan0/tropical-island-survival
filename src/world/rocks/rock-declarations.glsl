// Declarations for the rock colouring, put in front of three.js's Lambert fragment shader by rock-material.ts.
// rock-colour.glsl also needs the define CORAL_ROCK_STEEPEST; and, for a rock that lies in beds, ROCK_BEDS_APART (m).

// one kind of rock's surface (rocks-config.ts)
uniform float uRockScale;
uniform float uRockRelief;
uniform float uRockPit;
uniform float uRockBare;
uniform float uRockBleach;
uniform float uRockBarnacle;

// the height of the still sea surface
uniform float uSeaLevel;
uniform float uUnderWater;   // 1 while the eye is under water
// a debug switch: 5 drains the sea, to see its floor
uniform float uDebugMode;
// daylight: 0 at night, 1 by day
uniform float uDaylight;
// seconds on the clock the waves run by
uniform float uTime;
// wind strength, 0..1
uniform float uWind;
// how much of the net of light is drawn: 1 but for a debug switch
uniform float uLightNetShare;
// the player's own body, for his shadow (shaders/shared/own-shadow.glsl)
uniform vec3 uBodyFoot;
uniform vec3 uBodyHead;
uniform float uOwnShadowShare;
uniform float uWakeShare;
uniform vec3 uSunDirection;
// the wake of someone wading or swimming (shaders/shared/wake-shape.glsl)
uniform vec4 uWakeSteps[WAKE_STEPS];
uniform vec4 uWakeWays[WAKE_STEPS];
uniform vec4 uWader;
// a metre of old coral rock (coral-rock-picture.ts): red how light, green how high, blue and alpha its slopes
uniform sampler2D uCoralRock;
// the detail texture: red and green the slope of small waves, blue soft blotches, alpha a net of thin lines
uniform sampler2D uDetail;
// the caustics texture: the net of light on what lies under the water
uniform sampler2D uCaustics;

// where the point is in the world, and which way the surface faces there
varying vec3 vSurfacePosition;
varying vec3 vSurfaceNormal;
// how high it is over the sand
varying float vOverSand;

#include "../../shaders/shared/wake-shape"
#include "../../shaders/shared/own-shadow"
#include "../../shaders/shared/seatint"
