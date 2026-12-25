// What the colouring of the ground (terrain-colour.glsl) needs from outside main(): its uniforms and varying, and the
// chunks it calls. terrain-materials.ts puts this in front of three.js's Lambert fragment shader, with the defines that all
// of it goes by.
//
// Four things that the colouring might work out for every dot it reads from pictures, which the phone finds far cheaper:
// its noise (ground-colour/noise.glsl), the shore's shape (uShoreNow), the reef's cover (uReefCover) and the turf's broad
// patterns (uTurfPatterns).

uniform float uDebugMode;           // a debug switch: 5 drains the sea, to see its floor
uniform float uTime;                // seconds on the clock the waves run by
uniform float uSeaLevel;            // the height of the still sea surface
uniform float uUnderWater;          // 1 while the eye is under water
uniform float uDaylight;            // daylight, 0 at night to 1 by day
uniform float uGritAverage;         // the grit picture's average brightness (ground-grit.ts)
uniform float uWind;                // the wind's strength, 0 (none) to 1 (high)
uniform float uLightNetShare;       // how much of the net of light is drawn: 1 but for a debug switch
uniform float uGroundSeenDotByDot;  // 1, but 0 with the cost switch `ground by its corners` on
// the player's own body, for his shadow (shaders/shared/own-shadow.glsl)
uniform vec3 uBodyFoot;
uniform vec3 uBodyHead;
uniform float uOwnShadowShare;
uniform float uWakeShare;
// the wake of someone wading or swimming, which throws its own light on the floor (shaders/shared/wake-shape.glsl)
uniform vec4 uWakeSteps[WAKE_STEPS];
uniform vec4 uWakeWays[WAKE_STEPS];
uniform vec4 uWader;
uniform vec3 uCameraPosition;
uniform vec3 uSunDirection;         // the unit vector towards the sun
uniform vec3 uMoonDirection;        // and towards the moon
uniform vec3 uSkyHorizon;           // the sky's colour at the horizon
uniform float uNight;               // 0 by day to 1 at night
uniform sampler2D uDetail;          // the detail texture (detail-texture.ts)
uniform sampler2D uCaustics;        // the caustics texture (caustics-texture.ts)
uniform sampler2D uCloudShadeMap;   // the map of the clouds' shadows
uniform sampler2D uReefMap;         // the map of the coral heads (reef-map.ts)
uniform sampler2D uShoreNow;        // the shore in each direction from the centre, and the swash on it (sea/swash-picture.ts)
uniform sampler2D uReefCover;       // what covers the reef's floor (reef-cover-picture.ts)
uniform sampler2D uTurfPatterns;    // the turf's broad patterns (turf-picture.ts)
uniform sampler2D uTreeCover;       // what stands over the ground (tree-cover-map.ts)

varying vec3 vGroundPosition;   // this point's position in the world
// How far the place a dot's shadow is looked up at lies from the place its triangle has for it, in the shadow
// picture's own measure: nought, but where a dot shows another point of the ground than the one drawn
// (ground-colour/point-shown.glsl). terrain-materials.ts adds it to three.js's own reckoning.
vec4 groundShadowShift = vec4(0.0);
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif

#include "../shaders/shared/turns"
#include "../shaders/shared/noise"
#include "footpaths"
#include "island-shape/shore"
#include "../shaders/shared/lagwave"
#include "../shaders/shared/light-net"
#include "../shaders/shared/sky-in-water"
#include "../shaders/shared/light-under-sea"
#include "../shaders/shared/seen-through-surface"
#include "../shaders/shared/wake-shape"
#include "../shaders/shared/own-shadow"
#include "../shaders/shared/reef-rock"
#include "ground-colour/noise"
#include "ground-colour/tiles"
#include "swash-on-sand"
