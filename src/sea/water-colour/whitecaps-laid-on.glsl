// The wind's white laid on the water's colour: whitecaps near the eye, the far crests and the lagoon's shore waves.
//
// Goes by whitecaps.glsl, far-white-horses.glsl and lagoon-shore-waves.glsl, and by lagoon.glsl, lying-foam.glsl,
// ripples.glsl and wind-on-water.glsl. Changes colour.

// (Where there is less of it than this none of its net shows, and none is worked out.)
const float LEAST_WIND_FOAM = 0.08;
// The water under a white horse's foam.
const vec3 UNDER_WHITECAP = vec3(0.34, 0.66, 0.74);
// The froth of a whitecap is so dark in its creases.
const float WHITECAP_CREASES = 0.80;

// The far crests' white and the lagoon's shore waves', by the same rules. (Only the flat sheets have either.)
#ifndef WATER_STANDS_STEEP
if (windFoam > LEAST_WIND_FOAM || whiteCrests > 0.003) {
  vec4 foamSmall = vec4(0.5);
  vec4 foamFine = vec4(0.5);
  if (windFoam > LEAST_WIND_FOAM) {
    foamSmall = smallLaceAt(laceFrom, laceStepX, laceStepY);
    foamFine = fineLaceAt(laceFrom, laceStepX, laceStepY);
  }
  float white = max(whatWhitecapsLeave(windFoam, foamSmall, foamFine, 0.5, 1.0, dotAcross, inLagoon), whiteCrests)
    * smoothstep(0.03, 0.12, waterDepth);
  if (white > whitecapHere.x) {
    whitecapHere = vec4(white, windFoam, frothFacesSun(waveNormal, foamSmall.rg + foamFine.rg - 1.0), 1.0);
  }
}
#endif
#if defined(WATER_HAS_WHITECAPS) || !defined(WATER_STANDS_STEEP)
if (whitecapHere.y > 0.0 || whitecapHere.x > 0.0) {
  colour = mix(colour, UNDER_WHITECAP * (0.45 + 0.55 * uDaylight) * (1.0 - 0.8 * NIGHT), 0.3 * whitecapHere.y);
  vec3 shade = mix(SHADED_FOAM, SUNLIT_FOAM, whitecapHere.z) * mix(SHADED_FOAM * WHITECAP_CREASES, vec3(1.0), whitecapHere.w);
  colour = mix(colour, foamInThisLight(uDaylight, NIGHT) * shade, min(whitecapHere.x, 0.94));
}
#endif
