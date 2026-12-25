// Small wind waves coming ashore on the lagoon's beaches. sea/water-colour/lagoon-shore-waves.glsl draws them on the water,
// terrain-colour.glsl draws what they do on the sand, and in a high wind lagoon-shore-band.vert.glsl gives them real
// height; all three must agree, so all three use this.
//   no wind: none (the lagoon's edge only laps)
//   light air: ripples a finger or two high, a thread of white where they turn over
//   medium wind: small ones, flat, drawn by shading and foam alone
//   high wind: 2.3 times the size, with real height, coming in sets, running further up the sand
//
// Needs from outside: the chunk "noise" (shaders/shared/noise.glsl) and the uniform uWind (the wind's strength, 0 to
// 1), both from the includer, and the define WIND_BLOWS. Gives WIND_DIR, LW_T, LAGOON_WAVES_FROM_WIND,
// lagHi, lagEx, lagExposure, lagWave, lagSecondsInADot and lagFoam. It runs in a vertex shader too, so the vertex-shader rules apply (docs/DEVICE_NOTES.md).

// the way the wind blows (level, unit length)
const vec2 WIND_DIR = WIND_BLOWS;
// seconds between waves
const float LW_T = 2.1;
// The waves come from this wind up: below it lagExposure is nothing, and whoever draws them need work nothing out.
const float LAGOON_WAVES_FROM_WIND = 0.04;
// They are ripples up to the first of these winds, and a medium wind's waves by the second. A ripple is so much of one.
const vec2 LAGOON_WAVES_GROW = vec2(0.4, 0.66);
const float LAGOON_RIPPLES = 0.30;
const float LAGOON_RIPPLES_BY_WIND = 0.22;

// 0 up to a medium wind, 1 in a high one
float lagHi() {
  return smoothstep(0.7, 1.0, uWind);
}

// How open the lagoon shore near p is to the wind's waves: 1 where the wind blows onto the beach, 0.2 in the lee.
// Round the sandbank in the middle, where "outwards" says nothing about which way a beach faces, middling.
float lagEx(vec2 p) {
  float r = length(p);
  float facingTheWind = clamp(0.55 + 0.6 * dot(WIND_DIR, p / max(r, 1.0)), 0.2, 1.0);
  return mix(0.6, facingTheWind, smoothstep(40.0, 80.0, r));
}

// How strong the waves are on the shore near p: 0 with no wind, lagEx in a medium wind, 2.3 times that in a high one.
float lagExposure(vec2 p) {
  float ripples = LAGOON_RIPPLES * smoothstep(LAGOON_WAVES_FROM_WIND, LAGOON_RIPPLES_BY_WIND, uWind);
  float waves = smoothstep(LAGOON_WAVES_GROW.x, LAGOON_WAVES_GROW.y, uWind);
  return lagEx(p) * (mix(ripples, 1.0, waves) + 1.3 * lagHi());
}

// p = the place, depth = the depth of still water there (0 or less on the sand above the water's edge), t = the time.
// Returns x = seconds since a crest last passed here (on the sand: since it reached the water's edge),
//         y = how big that wave was along this stretch of shore (0..1, up to 1.5 in a high wind: they come in
//             stretches a few metres long, and in a high wind in sets - some half as big again, some half the size),
//         z = the same for the wave that comes next.
// The crests follow the depth: a wave slows as the water shallows (timeToEdge = the seconds it still needs to reach
// the edge, on a beach that falls 1 in 7, as the lagoon's do just under water), so the lines close up towards the
// shore. They do not arrive all at once along a beach: they come in at a slant, from the wind's side, and unevenly.
vec3 lagWave(vec2 p, float depth, float t) {
  // (a broken wave does not stall at the edge: it arrives at walking pace)
  float timeToEdge = 4.56 * (sqrt(clamp(depth, 0.0, 0.69) + 0.04) - 0.2) + max(depth - 0.69, 0.0) * 2.75;
  float slant = dot(p, WIND_DIR) * 0.06;
  float unevenness = 1.3 * noise(p * 0.045);
  // (a crest is never a ruled line)
  float raggedness = 0.15 * (noise(p * 1.9) - 0.5);
  float wavesGoneBy = (t + timeToEdge) / LW_T - slant + unevenness + raggedness;
  float wave = floor(wavesGoneBy);

  // The sizes of this wave and the next: in stretches along the shore, and in a high wind in sets.
  vec2 thisAndNext = vec2(wave, wave + 1.0);
  vec2 inSets = 0.95 + 0.3 * sin(thisAndNext * 1.93) + 0.25 * sin(thisAndNext * 0.71 + 2.0);
  vec2 setSize = mix(vec2(1.0), inSets, lagHi());
  float thisStretch = smoothstep(0.34, 0.62, noise(p * 0.16 + wave * vec2(5.3, 2.1)));
  float nextStretch = smoothstep(0.34, 0.62, noise(p * 0.16 + (wave + 1.0) * vec2(5.3, 2.1)));

  return vec3((wavesGoneBy - wave) * LW_T, thisStretch * setSize.x, nextStretch * setSize.y);
}

// A wave as big as this breaks white all through. Towards the ends of its stretch it is smaller, and its white thins to a
// thread: as wide there as in the middle, it was a white bar with square ends.
const float LAG_BREAKS_WHOLE = 0.8;
const float LAG_WHITE_LASTS = 0.24;   // seconds, in the middle of a stretch
const float LAG_THREAD_LASTS = 0.02;   // seconds, at its ends

// The front of a wave's foam comes in over so many dots.
const float LAG_FRONT_DOTS = 1.6;

// How long a crest takes over a dot that takes in so many metres of a beach (which falls 1 in 7), at that depth.
float lagSecondsInADot(float depth, float metresInADot) {
  return metresInADot * 0.33 / sqrt(clamp(depth, 0.0, 0.69) + 0.04);
}

// The foam a broken wave of the given size leaves, sinceCrest seconds after its crest passed: white at once, lace
// within a second (a bigger wave's lasts a little longer). At once is within a dot or two, which a crest takes
// secondsInADot to cross: white from one dot to the next, a wave's front was a flight of steps.
float lagFoam(float sinceCrest, float size, float secondsInADot) {
  float whole = smoothstep(0.06, LAG_BREAKS_WHOLE, size);
  float white = 1.0 - smoothstep(0.0, mix(LAG_THREAD_LASTS, LAG_WHITE_LASTS, whole), sinceCrest);
  float lace = mix(0.25, 0.8, whole) * exp(-sinceCrest / (0.7 + 0.25 * min(size, 2.0)));
  return smoothstep(0.06, 0.28, size) * max(white, lace) * smoothstep(0.0, LAG_FRONT_DOTS * max(secondsInADot, 0.001), sinceCrest);
}
