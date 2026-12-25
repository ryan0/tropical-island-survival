// The sky dome: the gradient, the sun, the moon, the Milky Way, shooting stars, and the clouds looked up in two sky
// pictures (sky-pictures.ts, cloud-bake.frag.glsl). The stars are drawn over it (stars.ts).
//
// Needs the defines
//   EARTH_CURVE, SLIDE_HEIGHT, HALF_A_DOT    for reading the sky pictures (sky-picture.glsl)
//   MOON_RADIUS      how far the moon's edge is from its middle (radians)
//   MOON_UP          the moon's height (as a sine) at which its light begins to pale the sky, and at which it has
//                    paled it in full
//   SKY_POLE         the unit vector towards the sky's north pole, which the stars turn about
//   MILKY_WAY_REACHES, MILKY_WAY_COLOUR, MILKY_WAY_LOST_TO_MOONLIGHT    the Milky Way's picture's layout, its
//                    colour at its brightest, and how much of it a full moon washes out
// the varying vViewDirection from sky.vert.glsl, hash from the noise chunk, lookUpSkyPicture (sky-picture.glsl),
// skyGradient and sunsBroadGlow (sky-gradient.glsl), and the night sky's parts (night-sky.glsl).

// Seconds on the clock.
uniform float uTime;
// 0 by day .. 1 at night.
uniform float uNight;
// Daylight: 0 with the sun at the horizon .. 1 in full day.
uniform float uDaylight;
// 1 when the camera is under water, and the water's own colour there.
uniform float uUnderWater;
uniform vec3 uUnderWaterColour;
// The unit vector towards the sun, and the sun's colour.
uniform vec3 uSunDirection;
uniform vec3 uSunColour;
// The unit vector towards the moon.
uniform vec3 uMoonDirection;
// The sky's colour overhead and at the horizon.
uniform vec3 uSkyOverhead;
uniform vec3 uSkyHorizon;
// The two sky pictures being blended, and how far from A to B.
uniform sampler2D uSkyPictureFrom;
uniform sampler2D uSkyPictureTo;
uniform float uSkyPictureBlend;
// How far the clouds of each picture have drifted since it was drawn, in km: A's x and z, then B's.
uniform vec4 uSkyPictureDrift;
// The colours of cloud in the sun and in shade.
uniform vec3 uCloudInSun;
uniform vec3 uCloudInShade;
// The sky's turn of the moment (sky-turn.ts): a direction in the galaxy's frame times this is one from the island.
uniform mat3 uSkyTurn;
// The Milky Way's picture (milky-way-picture.ts) and the moon's face (moon-face-picture.ts): no mipmaps, so they
// may be read inside the night's branch.
uniform sampler2D uMilkyWay;
uniform sampler2D uMoonFace;
// From the camera, which is the dome's middle, towards this dot.
varying vec3 vViewDirection;

#include "../shaders/shared/turns"
#include "../shaders/shared/noise"
#include "sky-picture"
#include "sky-gradient"
#include "night-sky"
#include "../shaders/shared/through-water"
#include "../shaders/shared/on-the-screen"

// The low sun's light on a cloud's lower parts, as a share of its light on the top.
const vec3 LOW_SUN_ON_CLOUD = vec3(0.95, 0.66, 0.58);

// Near enough the angle between two unit directions: the straight line between them across a ball of radius 1.
float angleBetween(vec3 a, vec3 b) {
  return sqrt(max(0.0, 2.0 - 2.0 * dot(a, b)));
}

void main() {
  // (SKY_BARE: a debug switch draws the dome in one colour and works out nothing more, to read what the sky costs.)
  #ifdef SKY_BARE
  gl_FragColor = vec4(onTheScreen(uSkyHorizon), 1.0);
  return;
  #endif
  vec3 direction = normalize(vViewDirection);
  float aboveHorizon = clamp(direction.y, 0.0, 1.0);

  // The sky's own colour: the gradient, and the evening's colours (sky-gradient.glsl).
  vec3 sky = skyGradient(normalize(direction.xz + 1e-5), aboveHorizon);
  float sunShows = 1.0 - uNight;

  // The sun: its glow and its disc.
  float fromSun = angleBetween(direction, uSunDirection);
  float sunGlow = sunsBroadGlow(fromSun) + 0.5 * exp(-fromSun * 16.0);
  sky += uSunColour * sunGlow * sunShows;
  // What stands beyond the air and the clouds: the sun's disc, the Milky Way, shooting stars and the moon's disc, each as
  // what it adds to the sky before it. (Cloud lost in haze takes the sky's colour, and these with it when they were part
  // of that: the moon shone whole through a bank of cloud low down.)
  vec3 beyond = (uSunColour * 1.5 + 0.3 - sky) * smoothstep(0.034, 0.026, fromSun);

  // The night sky (night-sky.glsl). The stars are drawn over the dome: stars.ts.
  if (uNight > 0.004) {
    float moonUp = smoothstep(MOON_UP.x, MOON_UP.y, uMoonDirection.y);
    beyond += milkyWay(direction, moonUp);
    beyond += shootingStar(direction);
    float fromMoon = angleBetween(direction, uMoonDirection);
    sky += moonsGlow(fromMoon);
    sky += moonlitAir(fromMoon, moonUp);
    if (fromMoon < MOON_RADIUS) beyond = mix(beyond, moonsFace(direction) - sky, moonsDisc(fromMoon));
  }

  // The clouds: looked up in the two sky pictures the sky is sliding between (sky-pictures.ts), each shifted to where
  // its clouds have drifted to by now.
  float clearOfCloud = 1.0;
  if (direction.y > -0.012) {
    vec4 fromPictureA = lookUpSkyPicture(uSkyPictureFrom, direction, uSkyPictureDrift.xy);
    vec4 fromPictureB = lookUpSkyPicture(uSkyPictureTo, direction, uSkyPictureDrift.zw);
    vec4 clouds = mix(fromPictureA, fromPictureB, uSkyPictureBlend) * smoothstep(-0.012, 0.004, direction.y);
    // The low sun's light is redder and weaker on a cloud's lower parts than on its top.
    float fullSunlight = clamp(uDaylight * 2.2 + smoothstep(0.04, 0.26, asin(aboveHorizon)), 0.0, 1.0);
    vec3 cloudInSun = uCloudInSun * mix(LOW_SUN_ON_CLOUD, vec3(1.0), fullSunlight);
    // (the sky shows where the clouds do not hide it, and through cloud lost in haze, which takes its colour)
    float skyShows = 1.0 - clouds.a + clouds.b;
    // (red was divided by 2.3 to fit in the picture)
    vec3 sunlitCloud = cloudInSun * clouds.r * mix(2.4, 1.85, uDaylight);
    vec3 shadedCloud = uCloudInShade * clouds.g * 0.82;
    sky = sky * skyShows + sunlitCloud + shadedCloud;
    clearOfCloud = 1.0 - clouds.a;
  }
  sky += beyond * clearOfCloud;

  // Haze low down, then the water's colour when under it.
  sky = mix(sky, uSkyHorizon, smoothstep(0.07, 0.0, direction.y) * 0.55);
  // (to an eye under water what lies beyond everything else is the water's own light: through-water.glsl)
  sky = mix(sky, waterLightFrom(uUnderWaterColour, direction.y), uUnderWater);
  // (a dot's worth of noise: it breaks up the bands a smooth gradient shows in 8-bit colour)
  sky += (hash(gl_FragCoord.xy) - 0.5) * (2.0 / 255.0);
  gl_FragColor = vec4(onTheScreen(sky), 1.0);
}
