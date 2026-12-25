// White horses far off, as crests that stand up between this place and the eye. (functions/far-white-horses.glsl has one
// family of them; those near the eye are whitecaps.glsl's.)
//
// Goes by lagoon.glsl, ripples.glsl and whitecaps.glsl. Sets whiteCrests, and windFoam: foam lying on the water, which the
// lagoon's shore waves add theirs to.

// The two families of white horses' crests: how far apart they are, and how fast they run (metres a second).
const float CRESTS_A_SPACING = 14.0;
const float CRESTS_A_SPEED = 4.0;
const float CRESTS_B_SPACING = 10.5;
const float CRESTS_B_SPEED = 3.5;

// In a high wind the chop crests and breaks: a stretch of a crest turns white and tumbles for a couple of seconds,
// and the foam it leaves lies on the water behind it, thinning to lace and fading as the crest runs on. Two
// families of crests cross, 28 degrees either side of the wind, so that there are no rows and so that from any
// side some crests are seen broadside on. In sheltered water - the lagoon, and the reef flat between the ocean
// beach and the breakers - they are a third the size, lower and fewer, and leave little foam (on the reef flat
// less still); in the lagoon only where it is deep, and none among the breakers themselves.
// windFoam: foam lying on the water (the lagoon's shore waves add theirs); whiteCrests: crests standing up.
float windFoam = 0.0;
float whiteCrests = 0.0;
#ifdef WATER_HAS_WHITECAPS
{
  // (Not over the reef, whose waves the mesh has: there the chop's own crests are white as far as they can be told apart.)
  #ifndef WATER_STANDS_STEEP
  if (cameraDistance > WHITECAPS_ARE_FAR.x && whitecaps > 0.003) {
    // (in sheltered water everything is measured three times larger, so the crests come out a third the size)
    float scale = 1.0 + 2.0 * sheltered;
    float crestBend = ((blotchesMedium - 0.5) * 2.5 + (blotchesLarge - 0.5) * 5.0 + (windPatches - 0.5) * 30.0)
      * scale;
    vec2 scaledXz = xz * scale;
    vec2 fromCamera = xz - cameraPosition.xz;
    float levelDistance = max(length(fromCamera), 1.0);
    fromCamera /= levelDistance;
    float crestHeight = mix(0.6, mix(0.15, 0.2, inLagoon), sheltered) * whitecaps * scale;
    float eyeHeight = max(cameraPosition.y - vWaterPosition.y, 0.4);
    float rise = crestHeight * levelDistance / eyeHeight;
    float rarity = mix(0.75, 0.59, whitecaps) + mix(0.09, 0.06, inLagoon) * sheltered;
    float shorter = 1.0 + 1.5 * sheltered;
    vec2 wind = WIND_DIR;
    // (28 degrees either way)
    vec2 directionA = vec2(wind.x * 0.883 - wind.y * 0.469, wind.x * 0.469 + wind.y * 0.883);
    vec2 directionB = vec2(wind.x * 0.883 + wind.y * 0.469, -wind.x * 0.469 + wind.y * 0.883);
    float pixelAlongA = abs(dot(pixelStepX, directionA)) + abs(dot(pixelStepY, directionA));
    float pixelAlongB = abs(dot(pixelStepX, directionB)) + abs(dot(pixelStepY, directionB));
    float farCrests = max(
      whiteHorses(scaledXz, crestBend, shorter, directionA, CRESTS_A_SPACING, CRESTS_A_SPEED,
        uTime, 3.1, rarity, fromCamera, rise, pixelAlongA * scale / CRESTS_A_SPACING),
      whiteHorses(scaledXz, -crestBend, shorter, directionB, CRESTS_B_SPACING, CRESTS_B_SPEED,
        uTime, 8.7, rarity, fromCamera, rise, pixelAlongB * scale / CRESTS_B_SPACING));
    whiteCrests = farCrests * smoothstep(WHITECAPS_ARE_FAR.x, WHITECAPS_ARE_FAR.y, levelDistance);
  }
  #endif
}
#endif
