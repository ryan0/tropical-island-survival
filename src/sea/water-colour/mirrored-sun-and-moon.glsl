// The sun and the moon mirrored: a broad sheen, the glitter on the ripples, and the sparkle of ripples too fine to draw.
//
// Goes by mirrored-sky.glsl, surface-tilt.glsl, ripples.glsl, wind-on-water.glsl and white-water.glsl. Sets glints, the
// light they add.

// The sun's sparkle on ripples too fine to draw: how rough those make the water in a calm and how much rougher
// in a high wind (the mean square of their slope: some two thirds of what is measured at sea, Cox and Munk's
// figures, since the ripples that are drawn carry the rest); how many dots of the picture a sparkle's cell is
// across; and how bright one is.
const float SPARKLE_IN_A_CALM = 0.004;
const float SPARKLE_BY_WIND = 0.009;
const float SPARKLE_DOTS_ACROSS = 2.4;
const float SPARKLE_BRIGHT = 2.5;
// Sparkles are drawn within the first of these distances of the eye (metres), and none beyond the second.
const vec2 SPARKLES_SEEN_WITHIN = vec2(90.0, 200.0);
// (at the first of these chances of one there is none to be seen, from the second on they are as bright as they come)
const vec2 SPARKLES_FAINT_WHERE_RARE = vec2(0.02, 0.40);
// (how far above the least height that shines a ripple's own must be to shine in full)
const float SPARKLE_FROM_FAINT_TO_FULL = 0.28;
// What the sun's glitter goes by further off: so much of the longest waves' slope and of the large ripples', in full
// from the second of these distances of the eye (m).
const vec2 GLITTER_GATHERS = vec2(0.3, 1.0);
const vec2 GLITTER_GATHERS_FROM = vec2(6.0, 26.0);
// The sun's whole image on glassy water: the power its mirrored direction's closeness to the sun is raised to
// (12000 is an image some two sun's widths across).
const float SUNS_IMAGE_SHARP = 12000.0;
// Nearer the eye than the first of these (metres) the sun and the moon are mirrored so, whole and small, in each ripple, and
// from the second on by glitter. (Its patches are a hand's breadth across: to an eye at the water's surface each was a white
// blot a tenth of the view wide, there on one frame and gone on the next.)
const vec2 GLITTER_BEYOND = vec2(0.45, 1.5);
// The sun's glitter is laid in patches of so many dots of the picture, but so many to a metre at least and at most. (A hand's
// breadth at every distance, near the eye each was a flat white flake.)
const float GLITTER_DOTS_ACROSS = 4.0;
const vec2 GLITTER_A_METRE = vec2(17.0, 136.0);
// The sun's path on the water: its broad sheen and the glitter in it, how bright and how narrow each is, under a high sun and
// under a low one, and what a low sun's path keeps of the sun's colours. It is so many times as narrow on calm water, and as
// wide as it gets from this wind on. (In photographs a low sun's path is a column of gold from the horizon to the eye; as
// faint and as white as a high sun's sheen it was a grey patch far off with a few white specks before it.)
const vec2 SUNS_SHEEN = vec2(0.06, 0.35);
const vec2 SUNS_SHEEN_NARROW = vec2(60.0, 40.0);
const vec2 SUNS_GLITTER = vec2(7.0, 12.0);
const vec2 SUNS_GLITTER_NARROW = vec2(340.0, 160.0);
const vec3 LOW_SUNS_PATH = vec3(1.0, 0.78, 0.50);
const float PATH_NARROWER_IN_CALM = 2.5;
const float PATH_WIDE_FROM_WIND = 0.4;
// It shows only below this wind: from it on the sun is all glitter.
const float GLASSY_BELOW_WIND = 0.4;
// How bright its faint sheen is, and its glitter.
const float MOON_SHEEN = 0.05;
const float MOON_GLITTER = 0.7;

// The sun and the moon mirrored: a broad sheen, and the sun's glitter on the ripples. (Each is worked out only
// while it is in the sky: the tests are on uniforms, which cost nothing to skip by.)
vec3 glints = vec3(0.0);
if (NIGHT < 1.0 && !isAllWhite) {
  // (Near the eye it goes by each ripple that is drawn. Further off those are finer than a dot, and by them it lay as
  // evenly as stars: the sun's glitter gathers in drifts, on the sides of the waves that lean towards it.)
  vec2 wavesLean = GLITTER_GATHERS.x * longSlope + GLITTER_GATHERS.y * largeRipples;
  vec3 leansToTheSun = normalize(mix(normal, normalize(waveNormal - vec3(wavesLean.x, 0.0, wavesLean.y)),
    smoothstep(GLITTER_GATHERS_FROM.x, GLITTER_GATHERS_FROM.y, cameraDistance)));
  float towardsSun = max(dot(reflect(-towardsCamera, leansToTheSun), uSunDirection), 0.0);
  float dotHere = max(max(length(pixelStepX), length(pixelStepY)), 1e-4);
  vec3 sunsPath = uSunColour * mix(vec3(1.0), LOW_SUNS_PATH, lowSun * lowSun) * sunShows;
  float narrower = mix(PATH_NARROWER_IN_CALM, 1.0, min(uWind / PATH_WIDE_FROM_WIND, 1.0));
  glints = sunsPath * pow(towardsSun, mix(SUNS_SHEEN_NARROW.x, SUNS_SHEEN_NARROW.y * narrower, lowSun))
    * mix(SUNS_SHEEN.x, SUNS_SHEEN.y, lowSun);
  if (towardsSun > 0.985) {
    // (at the two sizes that the one wanted here falls between, blended, as the sparkle below)
    float glitterWanted = clamp(1.0 / (GLITTER_DOTS_ACROSS * dotHere), GLITTER_A_METRE.x, GLITTER_A_METRE.y);
    float glitterDoubled = log2(glitterWanted / GLITTER_A_METRE.x);
    float finerGlitter = GLITTER_A_METRE.x * exp2(ceil(glitterDoubled));
    vec2 glitterDrift = vec2(uTime * 3.0, -uTime * 2.4);
    float glitter = smoothstep(0.56, 0.86, mix(noise(xz * finerGlitter + glitterDrift),
      noise(xz * finerGlitter * 0.5 + glitterDrift), ceil(glitterDoubled) - glitterDoubled));
    float byGlitter = smoothstep(GLITTER_BEYOND.x, GLITTER_BEYOND.y, cameraDistance);
    glints += sunsPath * mix(pow(towardsSun, SUNS_IMAGE_SHARP) * 5.0,
      pow(towardsSun, mix(SUNS_GLITTER_NARROW.x, SUNS_GLITTER_NARROW.y * narrower, lowSun))
        * mix(SUNS_GLITTER.x, SUNS_GLITTER.y, lowSun) * glitter * min(uWind * 2.3, 1.3), byGlitter);
  }
  // Sparkle. The ripples drawn here are the larger ones; on them ride finer ones, too small to draw, and now and
  // then one of those is tilted just so and flashes the sun at the eye. How often goes by how far a facet would
  // have to be tilted from the ripple it rides on, against how rough the wind has made the water: so the sparkle
  // is thick under the sun and thins out to a few points far to either side, and those few are what show that
  // clear water has a surface. (The gate is on arithmetic, not on a texture.)
  vec3 halfway = normalize(towardsCamera + uSunDirection);
  float facetFaces = max(dot(halfway, leansToTheSun), 0.05);
  float tiltNeeded = 1.0 / (facetFaces * facetFaces) - 1.0;
  // (Not far off, where the glitter above is all that could be told apart: the open sea is spared the work.)
  float sparkleChance = exp(-tiltNeeded / (SPARKLE_IN_A_CALM + SPARKLE_BY_WIND * uWind))
    * (1.0 - smoothstep(SPARKLES_SEEN_WITHIN.x, SPARKLES_SEEN_WITHIN.y, cameraDistance));
  if (sparkleChance > SPARKLES_FAINT_WHERE_RARE.x) {
    // (A sparkle is a few dots of the picture across, near the eye and far off: the pattern is laid at the two
    // sizes, each twice the other, that the size of a dot here falls between, and the two are blended. At one
    // size for all distances the near sparkles were white blots a finger long, and the far ones a snow of
    // specks.)
    float sizeWanted = log2(1.0 / (SPARKLE_DOTS_ACROSS * dotHere));
    float finerSize = exp2(ceil(sizeWanted));
    vec2 sparkleDrift = vec2(uTime * 2.3, -uTime * 1.9);
    float sparkle = mix(noise(xz * finerSize + sparkleDrift), noise(xz * finerSize * 0.5 + sparkleDrift),
      ceil(sizeWanted) - sizeWanted);
    // (the noise is mostly near a half: above 0.58 lies a quarter of it, above 0.82 a few points in a thousand)
    float sparkleFrom = 0.88 - 0.36 * sqrt(sparkleChance);
    // (Most are faint and few are white: all as bright as each other, they were chips of paper on the water.)
    float shines = smoothstep(sparkleFrom, sparkleFrom + SPARKLE_FROM_FAINT_TO_FULL, sparkle);
    // (And the rarer they are, the fainter: on a rough sea, far to the side of the sun, single white dots lay as
    // evenly as spilt salt.)
    glints += uSunColour * SPARKLE_BRIGHT * shines * shines * sunShows
      * smoothstep(SPARKLES_FAINT_WHERE_RARE.x, SPARKLES_FAINT_WHERE_RARE.y, sparkleChance);
  }
  // (On glassy water the sun is mirrored whole, not scattered into glitter. Its image is small: drawn several
  // times the sun's own width, it lay on clear water near the eye as white blots a pace across.)
  #ifndef WATER_ON_A_PLAIN_DAY
  if (uWind < GLASSY_BELOW_WIND) {
    glints += uSunColour * pow(towardsSun, SUNS_IMAGE_SHARP) * 5.0 * (1.0 - smoothstep(0.0, GLASSY_BELOW_WIND, uWind))
      * sunShows;
  }
  #endif
}
// (The moon's light on the water is glitter too, round the moon's own small image, with a faint sheen about
// it: as one broad patch of white it was a floodlight on ice.)
if (NIGHT > 0.0 && !isAllWhite) {
  float towardsMoon = max(dot(mirrored, uMoonDirection), 0.0);
  vec3 moonGlints = MOONLIGHT * pow(towardsMoon, 20.0) * MOON_SHEEN;
  if (towardsMoon > 0.97 && NIGHT > 0.01) {
    float glitter = smoothstep(0.5, 0.8, noise(xz * 11.0 + vec2(uTime * 2.0, -uTime * 1.6)));
    moonGlints += MOONLIGHT
      * (pow(towardsMoon, 200.0) * MOON_GLITTER * glitter * smoothstep(GLITTER_BEYOND.x, GLITTER_BEYOND.y, cameraDistance)
        + pow(towardsMoon, 1500.0) * MOON_GLITTER);
  }
  glints += moonGlints * NIGHT;
}
