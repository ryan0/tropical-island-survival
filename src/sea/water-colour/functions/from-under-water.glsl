// The surface seen from under water: the window of sky overhead and the mirror beyond it.

// How much slower light goes in water than in air, which is what bends it at the surface; and the share of light
// that water mirrors when met square on (the rest is Fresnel's law, as Schlick wrote it).
const float WATER_INDEX = 1.33;
const float MIRRORED_SQUARE_ON = 0.02;
// How much brighter the sky is drawn through the window than from the beach: an eye in the dim of the water is
// opened wider.
const float WINDOW_BRIGHTER = 1.2;
// The sun through the window is no disc: the ripples smear it into a dazzle this wide (radians), this bright.
// (Narrower, each ripple that swept the eye's line across the sun drew it as a thin bright ring with a dark
// middle: wide enough, the ring closes into a white piece.)
const float SUNS_DAZZLE_ACROSS = 0.09;
const float SUNS_DAZZLE = 3.0;
// How steep the ripples are from below, in a calm and in the usual breeze, against how the top side draws them (a
// ripple bends the light that comes down through it far more than it tilts the light it mirrors); and how much
// brighter and darker they make the window, gathering the light and spreading it.
const vec2 RIPPLES_FROM_BELOW = vec2(1.0, 2.6);
const float WINDOW_LENSED = 0.7;
// Outside the window the surface is a mirror, but never a clean one: its finest facets tip far enough, here and
// there, to show the low sky, as crisp glints. They are thick just outside the window's edge and die away
// outwards (over so much of seenFromUnderWater's getsOut), with a faint sheen under them at the edge itself.
// A facet glints where the fine pattern is above the first of GLINTS_FROM far from the window (or far from the
// sun, for the sun's own glints in the window), the second at it: the pattern is mostly near a half. GLINT_EDGE is
// how soft a glint's edge is, in the same measure.
const float SHEEN_AT_WINDOWS_EDGE = 0.1;
const float GLINTS_DIE_OVER = 0.35;
const vec2 GLINTS_FROM = vec2(0.66, 0.52);
const float GLINT_EDGE = 0.035;
// The sun's glints in the window: how far from the sun they reach (radians, in air), and how bright they are.
const float SUN_GLINTS_OVER = 0.55;
const float SUN_GLINTS = 1.0;
// (they begin at these levels of the fine pattern, far from the sun and at it, as the mirror's do at GLINTS_FROM)
const vec2 SUN_GLINTS_FROM = vec2(0.68, 0.59);
// What the mirror shows: the floor under the water, pale sand or a dark coral head, as far off as this at most.
const vec3 FLOOR_IN_THE_MIRROR = vec3(0.80, 0.80, 0.76);
const vec3 HEAD_IN_THE_MIRROR = vec3(0.34, 0.40, 0.33);
const float MIRROR_REACHES = 45.0;
// Foam from below: a ceiling of bubbles with the daylight in it, pale where it is thin and a little greyer where
// it is thick enough to keep some of the light out.
const vec3 THIN_FOAM_FROM_BELOW = vec3(0.82, 0.95, 0.96);
const vec3 THICK_FOAM_FROM_BELOW = vec3(0.66, 0.82, 0.86);

// The surface as the ripples tilt it, for an eye under it: the wave's own slope (waveUp, the mesh's), the three
// ripple readings and a finer one made for it alone, turned back to the world's axes as the top side turns them. Less in
// a light air, and never quite flat.
vec3 rippledFromBelow(vec3 waveUp, vec2 largeSlope, vec2 mediumSlope, vec2 smallSlope, vec2 finestSlope) {
  float ruffling = mix(RIPPLES_FROM_BELOW.x, RIPPLES_FROM_BELOW.y, clamp(uWind / USUAL_WIND, 0.0, 1.0));
  vec2 slope = (largeSlope * 0.2 + mediumSlope * 0.4 + smallSlope * 1.0 + finestSlope * 0.7) * ruffling;
  return normalize(normalize(waveUp) + vec3(-slope.x, 0.0, -slope.y));
}

// From under water the surface is two things. Overhead, and out to about 49 degrees from straight up, it is a
// window: all the sky from horizon to horizon is drawn together into that round of it, with the sun and the clouds
// in it, and every ripple bends it. Further out no light from above comes down the line of sight at all, and the
// surface is a mirror of what lies under it: pale sand and dark coral heads in shallow water, the dark in deep.
// (Snell's window.) Between the two the mirror comes in as Fresnel's law has it, and ripples too small to draw
// leave a pale sheen on it. Foam is neither: a lit cloud. What is seen then comes to the eye through the water
// between, like anything else (through-water.glsl).
// towardsCamera: from this point of the surface to the eye. surfaceUp: the surface's normal (either way up).
// xz: where this point is. waterDepth: how deep the water is under it. gathered: how much of the light the ripples
// gather here, 0 to 1 (a half is as much as on flat water), broadly (x) and by their finest facets (y). foam: how
// much foam lies here, 0 to 1; foamLumps: its pattern, in broad lumps (x) and in bubbles (y).
vec3 seenFromUnderWater(vec3 towardsCamera, float cameraDistance, vec3 surfaceUp, vec2 xz, float waterDepth,
    vec2 gathered, float foam, vec2 foamLumps) {
  vec3 sight = -towardsCamera;
  vec3 up = surfaceUp.y < 0.0 ? -surfaceUp : surfaceUp;
  // (1 where the line of sight meets the surface square on)
  float squareness = dot(sight, up);
  // Out into the air: the line of sight is bent away from straight up, and where this is nothing or less it does
  // not get out at all.
  float getsOut = 1.0 - WATER_INDEX * WATER_INDEX * (1.0 - squareness * squareness);
  float squareInAir = sqrt(max(getsOut, 0.0));
  float slanting = 1.0 - squareInAir;
  float slanting2 = slanting * slanting;
  float mirrors = MIRRORED_SQUARE_ON + (1.0 - MIRRORED_SQUARE_ON) * slanting2 * slanting2 * slanting;
  vec3 intoAir = normalize(WATER_INDEX * sight + (squareInAir - WATER_INDEX * squareness) * up);
  float daylight = (0.25 + 0.75 * uDaylight) * (1.0 - 0.8 * NIGHT);

  // The sky through the window, as the sky dome draws it (sky/sky-gradient.glsl), with the sun and its glow. The
  // sun is no disc from here: the ripples smear it into a dazzle, and break that into pieces that dance.
  float sunShows = 1.0 - NIGHT;
  vec3 sky = skyGradient(normalize(intoAir.xz + 1e-5), clamp(intoAir.y, 0.0, 1.0));
  float fromSun = sqrt(max(0.0, 2.0 - 2.0 * dot(intoAir, uSunDirection)));
  float sunsDazzle = exp(-fromSun * fromSun / (SUNS_DAZZLE_ACROSS * SUNS_DAZZLE_ACROSS));
  // (And through ripples the sun is in a thousand places at once: every facet that bends its light to the eye
  // glints, thick about where the sun stands and thinning away from it. The window in the photographs is a field
  // of such white pieces on blue, not a smooth sky.)
  float nearTheSun = exp(-fromSun * fromSun / (SUN_GLINTS_OVER * SUN_GLINTS_OVER));
  float sunGlintsFrom = mix(SUN_GLINTS_FROM.x, SUN_GLINTS_FROM.y, nearTheSun);
  float sunGlints = smoothstep(sunGlintsFrom, sunGlintsFrom + GLINT_EDGE, gathered.y) * nearTheSun;
  sky += uSunColour * sunShows * (sunsBroadGlow(fromSun) * 1.3 + 0.45 * exp(-fromSun * 9.0)
    + SUNS_DAZZLE * sunsDazzle + SUN_GLINTS * sunGlints);
  // (the moon, by night)
  float fromMoon = sqrt(max(0.0, 2.0 - 2.0 * dot(intoAir, uMoonDirection)));
  sky += MOONLIGHT * NIGHT * (0.25 * exp(-fromMoon * 8.0)
    + exp(-fromMoon * fromMoon / (SUNS_DAZZLE_ACROSS * SUNS_DAZZLE_ACROSS)));
  // The clouds, from the sky's own pictures, as the top side mirrors them. (Only in the window: the pictures have
  // no mipmaps, and may be read inside a branch.)
  if (mirrors < 1.0) {
    float across = atan(intoAir.z, intoAir.x) / FULL_TURN + 0.5;
    float upSky = -0.5 + sqrt(0.25 + 2.0 * asin(clamp(intoAir.y, 0.0, 1.0)) / QUARTER_TURN);
    vec4 clouds = mix(texture2DLodEXT(uSkyPictureFrom, vec2(across, upSky), 0.0), texture2DLodEXT(uSkyPictureTo, vec2(across, upSky), 0.0),
      uSkyPictureBlend);
    // (red was divided by 2.3 to fit in the picture)
    sky = sky * (1.0 - clouds.a + clouds.b)
      + uCloudInSun * clouds.r * mix(2.4, 1.85, uDaylight) + uCloudInShade * clouds.g * 0.82;
  }
  float lensed = 1.0 + WINDOW_LENSED * (gathered.x - 0.5);
  vec3 window = sky * WINDOW_BRIGHTER * lensed;

  // The mirror. The line of sight goes down from the surface as steeply as it came up to it, and meets the floor
  // so far off: there the floor is as deep as its picture says, and a coral head stands or does not (the reef's
  // map: neither picture has mipmaps). So the mirror shows the pale shallows and the dark heads, bent by every
  // ripple, and beyond them the water's own colour.
  vec3 mirroredSight = sight - 2.0 * squareness * up;
  float toTheFloor = min(waterDepth / max(-mirroredSight.y, 0.1), MIRROR_REACHES);
  vec2 onFloor = xz + mirroredSight.xz * toTheFloor;
  float depthThere = max(uSeaLevel - groundHeightAt(onFloor), 0.0);
  vec2 reefUvThere = onFloor / REEF_MAP_SPAN + 0.5;
  float headThere = 0.0;
  if (abs(reefUvThere.x - 0.5) < 0.49 && abs(reefUvThere.y - 0.5) < 0.49) {
    headThere = smoothstep(0.25, 0.85, texture2D(uReefMap, reefUvThere).g);
  }
  vec3 floorLit = mix(FLOOR_IN_THE_MIRROR, HEAD_IN_THE_MIRROR, headThere)
    * exp(-depthThere * vec3(0.05, 0.02, 0.015)) * daylight;
  vec3 mirror = seenThroughWater(floorLit, uUnderWaterColour, toTheFloor, mirroredSight.y);
  // (The glints: the surface's finest facets tip far enough, here and there, to show the low sky and the sun's
  // light in it. Thick just outside the window's edge, fewer further out, and each one crisp: dark mirror and
  // bright glint side by side are what make the underside look like metal.)
  float nearTheWindow = exp(min(getsOut, 0.0) / GLINTS_DIE_OVER);
  // (far off they are the tips of coarser ripples: fewer of those are let glint, so that the far surface is
  // set with small pieces and not with slabs)
  float glintsFrom = mix(GLINTS_FROM.x, GLINTS_FROM.y, nearTheWindow) + 0.05 * smoothstep(8.0, 30.0, cameraDistance);
  float glints = smoothstep(glintsFrom, glintsFrom + GLINT_EDGE, gathered.y) * (0.3 + 0.7 * nearTheWindow);
  vec3 glintLight = (0.8 * uSkyHorizon + 0.7 * uSunColour * sunShows) * WINDOW_BRIGHTER * daylight;
  mirror = mix(mirror, glintLight, clamp(glints + SHEEN_AT_WINDOWS_EDGE * nearTheWindow, 0.0, 1.0));

  vec3 colour = mix(window, mirror, mirrors);

  // Foam: a ceiling of bubbles with the daylight in it, ragged at its edges, and in it a grain of the bubbles
  // themselves.
  float foamCover = smoothstep(0.18, 0.6, foam + (foamLumps.x - 0.5) * 0.3);
  // (The lace is a bright net with dark holes: turned over, bright bubbles packed together. Faintly: drawn
  // strongly it was a hide of dark spots.)
  float bubbles = 1.0 - smoothstep(0.3, 0.8, foamLumps.y);
  vec3 foamLit = mix(THIN_FOAM_FROM_BELOW, THICK_FOAM_FROM_BELOW, smoothstep(0.45, 1.0, foam))
    * (0.74 + 0.36 * foamLumps.x + 0.07 * bubbles) * daylight;
  colour = mix(colour, foamLit, foamCover * 0.92);

  return seenThroughWater(colour, uUnderWaterColour, cameraDistance, sight.y);
}
