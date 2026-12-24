// Declarations for the coral colouring; put in front of three.js's Lambert fragment shader by reef-material.ts.

// the detail texture: red and green the slope of small waves, blue soft blotches, alpha a net of thin lines
uniform sampler2D uDetail;
// the caustics texture: the net of light on what lies under the water
uniform sampler2D uCaustics;
// seconds on the clock the waves run by
uniform float uTime;
// daylight: 0 at night, 1 by day
uniform float uDaylight;
// the height of the still sea surface
uniform float uSeaLevel;
uniform float uUnderWater;   // 1 while the eye is under water
// a debug switch: 5 drains the sea, to see its floor
uniform float uDebugMode;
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
// the camera's position: three.js does not fill in cameraPosition for a Lambert material
uniform vec3 uCameraPosition;

// the corals' surfaces close to (coral-surface-picture.ts): red a brain coral's ridges, green a boulder coral's
// skin, blue warts, alpha a boulder coral's knobs; each 1 where the surface stands proud and 0 in its hollows
uniform sampler2D uCoralSurface;

#ifdef READS_REEF_ROCK
// the ground's big tiles, one of which is the reef's hard floor (world/ground-tile-layers.ts)
precision lowp sampler2DArray;
uniform sampler2DArray uGroundTiles;
#include "../../shaders/shared/reef-rock"
#endif

// where the point is in the world, and which way the surface faces there
varying vec3 vSurfacePosition;
varying vec3 vSurfaceFacing;
// what the surface is like: the shares of the picture's three patterns (coral-shapes.ts)
varying vec3 vSurfaceKind;

#include "../../shaders/shared/wake-shape"
#include "../../shaders/shared/own-shadow"
#include "../../shaders/shared/seatint"
