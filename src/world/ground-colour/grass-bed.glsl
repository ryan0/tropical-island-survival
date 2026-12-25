// Where the beds of turtle grass lie, and the colour of their canopy seen from off them. The leaves are placed by these
// same lines, written once more in sea-plants/grass-beds.ts: what is changed here is changed there, but for how each
// pattern goes far off.
//
// Goes by reef-layout.glsl. Sets grassBed and grassCanopy; takes away from hard.

// The depths it is looked for at (m, a little past where it is placed: sea-plants-config.ts); how far the noise shifts
// where its beds are read, by broad stretches and by clumps (m); and its canopy where green and where old and brown (both
// darker than rock).
const vec2 GRASS_DEPTHS = vec2(0.6, 5.2);
const vec2 GRASS_STRAYS = vec2(4.0, 1.6);
const vec3 GREEN_CANOPY = vec3(0.195, 0.205, 0.088);
const vec3 BROWN_CANOPY = vec3(0.19, 0.14, 0.07);

// The alpha of the reef's map says from its middle down how thick a bed is. It is read astray by the noise, for its own dots
// are 0.6 m across and a bed's edge drawn by them ran straight; and the same noise parts the bed into clumps, thin places
// and hollows blown bare. Rock gives way to just what is dark with leaves, so that no line of clean sand is left between
// the two; in the middle of a bed the hollows are sand.
float grassBed = 0.0;
vec3 grassCanopy = GREEN_CANOPY;
if (waterDepth > GRASS_DEPTHS.x && waterDepth < GRASS_DEPTHS.y) {
  float stretches = groundNoise(xz * 0.37 + 14.0) - 0.5;
  float clumpsShown = patternShown(1.1);
  float tuftsShown = patternShown(3.1);
  float clumps = (groundNoise(xz * 1.1 + 77.0) - 0.5) * clumpsShown;
  float tufts = (groundNoise(xz * 3.1 + 31.0) - 0.5) * tuftsShown;
  vec2 strays = GRASS_STRAYS.x * vec2(stretches, groundNoise(xz.yx * 0.37 + 52.0) - 0.5)
    + GRASS_STRAYS.y * vec2(clumps, tufts);
  float bedHere = clamp(1.0 - texture2D(uReefMap, reefUv + strays / REEF_MAP_SPAN).a * 255.0 / 128.0, 0.0, 1.0);
  float density = 0.9 * bedHere - 0.5 + 1.8 * stretches + 1.5 * clumps + tufts;
  // (its edge is frayed finer than its clumps are: the last few leaves and the runners between them)
  float fraysShown = patternShown(7.3);
  density += 0.8 * (groundNoise(xz * 7.3 + 5.0) - 0.5) * fraysShown;
  float softer = softerCut(1.5, clumpsShown) + softerCut(1.0, tuftsShown) + softerCut(0.8, fraysShown);
  grassBed = smoothstep(-softer, 0.5 + softer, density) * smoothstep(0.0, 0.15, bedHere);
  grassCanopy = mix(BROWN_CANOPY, GREEN_CANOPY, smoothstep(-0.16, 0.12, clumps + 0.6 * stretches)) * (1.0 + 2.2 * tufts);
  hard *= 1.0 - max(smoothstep(0.0, 0.3, grassBed), smoothstep(0.9, 1.0, bedHere));
}
