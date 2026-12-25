// What the last tides left on the dry beach: bits of coral and shell, thickest along the line where the high tide left its
// drift, and along the same line the wrack (ground-tiles/wrack-tile.ts): dead sea grass, weed and splinters of wood in
// a mass of crumbs, in stretches, never a drawn line. The lagoon's small waves leave a low, thin, loose scatter of it and
// no heaps.
//
// Goes by what the parts before it set. Changes sand and sunOnSlopes; sets wrack.

// Bits of coral and shell, from the loose sand's picture, which has their relief: what share of them shows anywhere, and
// how much more along the tide's line. Their colours; and how often the kinds change places, so many times over a pattern's
// whole rise.
const vec2 BEACH_BITS = vec2(0.3, 0.6);
const vec3 BLEACHED_BIT = vec3(0.79, 0.775, 0.74);
const vec3 GREY_BIT = vec3(0.55, 0.535, 0.51);
const vec3 PINK_BIT = vec3(0.74, 0.62, 0.56);
const float BITS_KINDS = 7.0;

// The wrack: how thickly it lies, at most; and how near the eye it shows (m).
const float WRACK = 0.86;
const float WRACK_WITHIN = 130.0;
// It lies in a narrow broken line of heaps, with a few loose things about them: how much of the drift line's middle and of
// a stretch a spot must be in for any, and for all of it.
const vec2 WRACK_HEAPS = vec2(0.3, 0.98);
// (its line is this many times narrower than the drift's, squared, where there is least of it and where there is most)
const vec2 WRACK_WIDTHS = vec2(3.0, 0.5);
// From where to where in the pattern it goes from least to most, how much of it the lagoon leaves to the ocean, and what
// is left of it where there is least.
const vec2 WRACK_HEAPED = vec2(0.32, 0.68);
const float WRACK_ON_LAGOON = 0.68;
const float WRACK_LEAST = 0.68;
const float WRACK_CLUMPS_BY_GRIT = 1.6;
// An older tide's line: so many of the drift line's widths above it, wandering by so many, so many times narrower; how
// much of it there is to the new, what the sun has done to its colour, and in which part of the pattern any is left.
const float OLDER_WRACK_ABOVE = 1.9;
const float OLDER_WRACK_WANDERS = 1.6;
const float OLDER_WRACK_NARROWER = 1.7;
const float OLDER_WRACK = 0.85;
const vec3 OLDER_WRACK_BLEACHED = vec3(1.4, 1.45, 1.45);
const vec2 OLDER_WRACK_WHERE = vec2(0.36, 0.56);
// The loose bits about the lines and between them, at most.
const float WRACK_STRAYS = 0.36;
// How strongly its things and their shadows are shaded, and its lumps against that.
const float WRACK_SHADOWS = 1.5;
const float WRACK_RELIEF = 2.4;

float wrack = 0.0;

if (height > 0.2 && !isSeaFloor) {
  float driftLine = mix(0.85, 0.34, lagoonSide);
  float driftsNoise = groundNoise(xz * 0.21);
  float driftWander = 0.25 * driftsNoise * (1.0 - 0.6 * lagoonSide);
  float driftWidth = mix(0.13, 0.07, lagoonSide);
  float onDrift = exp(-pow((height - driftLine - driftWander) / driftWidth, 2.0));
  float twoStepsNoise = groundNoise(xz * 0.45 + 17.0);
  float bits = (BEACH_BITS.x + BEACH_BITS.y * onDrift) * (0.3 + 1.4 * twoStepsNoise)
    * smoothstep(0.2, 0.45, height);
  // (never quite all of them: at that threshold the bare sand between them would be a bit too)
  bits = min(bits, 0.9);
  float bitCover = smoothstep(1.0 - bits, 1.03 - bits, looseSandHere.a);
  // (The kinds go by the broad patterns, in bands a hand or two across: told from the reading that cuts it out, a bit was
  // peppered with all three along its edge, and twinkled as the eye crept.)
  float bitsKind = fract(BITS_KINDS * (twoStepsNoise + driftsNoise));
  vec3 bitColour = mix(BLEACHED_BIT, mix(GREY_BIT, PINK_BIT, step(0.8, bitsKind)), step(0.62, bitsKind));
  sand = mix(sand, bitColour, bitCover);
  if (isWrack && cameraDistance < WRACK_WITHIN) {
    // The wrack is heaped here and nearly gone there, over a few steps and over many. (By patterns read already: each
    // reading more was a hundredth of the frame.)
    float wrackHeaped = smoothstep(WRACK_HEAPED.x, WRACK_HEAPED.y,
      0.62 * groundNoise(xz * 0.17 + 31.0) + 0.38 * twoStepsNoise);
    float wrackClump = 0.6 * groundNoise(xz * 1.7 + 12.0) + 0.4 * clamp(0.5 + WRACK_CLUMPS_BY_GRIT * broadGrit, 0.0, 1.0);
    float wrackLine = pow(onDrift, mix(WRACK_WIDTHS.x, WRACK_WIDTHS.y, max(wrackHeaped, lagoonSide)))
      * mix(WRACK_LEAST, 1.0, wrackHeaped) * mix(1.0, WRACK_ON_LAGOON, lagoonSide);
    // (and higher up, in places, what is left of an older and higher tide's, thinner and bleached; with loose bits between)
    float aboveDrift = (height - driftLine - driftWander) / driftWidth;
    float aboveOlderLine = aboveDrift - OLDER_WRACK_ABOVE - OLDER_WRACK_WANDERS * (broadPatches - driftsNoise);
    float olderLine = exp(-pow(aboveOlderLine * OLDER_WRACK_NARROWER, 2.0))
      * smoothstep(OLDER_WRACK_WHERE.x, OLDER_WRACK_WHERE.y, 1.0 - twoStepsNoise + 0.5 * (broadPatches - 0.5));
    float strays = WRACK_STRAYS * smoothstep(-1.5, 0.0, aboveDrift)
      * smoothstep(OLDER_WRACK_ABOVE + 1.5, OLDER_WRACK_ABOVE, aboveDrift);
    float isOlder = clamp(olderLine - wrackLine, 0.0, 1.0);
    float wrackHeaps = max(wrackLine, OLDER_WRACK * olderLine) * (0.2 + 1.3 * wrackClump);
    wrack = max(WRACK * smoothstep(WRACK_HEAPS.x, WRACK_HEAPS.y, wrackHeaps), strays * wrackClump)
      * (1.0 - smoothstep(0.6 * WRACK_WITHIN, WRACK_WITHIN, cameraDistance));
    vec2 wrackFrom = thingsShowFrom(wrack);
    float wrackCover = coverOfThings(litterTile, litterInADot, wrackFrom, wrack,
      coverInClumps(wrack, WRACK_FULL_COVER * wrack, rankOfClump(wrackClump, 1.7)), thingsBlur);
    // (a heap has a light side and a dark one, and the sand beside it lies in its shadow)
    float wrackRelief = mix(wrackCover - inShadowOfThings(litterTileSunward, wrackFrom, wrack),
      WRACK_RELIEF * (litterTile.a - litterTileSunward.a),
      wrackCover * smoothstep(0.3, 0.7, wrack));
    sand = mix(sand, litterTile.rgb * mix(vec3(1.0), OLDER_WRACK_BLEACHED, isOlder), wrackCover)
      * litAgainstSun(wrackRelief, WRACK_SHADOWS * (1.0 - thingsBlur) * sunOnRelief);
    sunOnSlopes *= 1.0 - wrackCover;
  }
}
