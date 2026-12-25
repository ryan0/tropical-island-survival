// The lagoon's shore waves: from a medium wind up, small waves come ashore on the lagoon's beaches (lagwave.glsl;
// terrain-colour.glsl draws what they do on the sand; in a high wind the band mesh gives them height). The water there is
// too clear and thin to show much: ahead of each crest its face is a faint darker band (there you look into the water, not
// at the sky), its back a thin line of sky; from where it breaks - the bigger the wave, the further out - it is white.
//
// Goes by laid-together.glsl, mirrored-sky.glsl and colour-of-the-water.glsl. Changes colour; adds to windFoam.

#ifdef WATER_IS_LAGOON
// (and only from the wind that raises them: below it lagExposure is nothing)
if (uWind > LAGOON_WAVES_FROM_WIND && depthOverSand < 1.6) {
  float shoreWaves = lagExposure(xz);
  if (shoreWaves > 0.003) {
    vec3 shoreWave = lagWave(xz, depthOverSand, uTime);
    float secondsSinceCrest = shoreWave.x;
    // 0 as a crest passes, 1 as the next one comes
    float wavePhase = secondsSinceCrest / LW_T;
    float waveSize = shoreWave.y * shoreWaves;
    float nextWaveSize = shoreWave.z * shoreWaves;
    float shoaling = (1.0 - smoothstep(0.4, 1.5, depthOverSand)) * smoothstep(0.14, 0.28, depthOverSand)
      * min(nextWaveSize, 1.0);
    float waveFace = smoothstep(0.80, 0.95, wavePhase) * (1.0 - smoothstep(0.95, 1.0, wavePhase)) * shoaling;
    colour = mix(colour, waterColour * 0.45, waveFace * 0.7 * max(waterHides, waveFace * 0.3));
    float waveBack = smoothstep(0.94, 1.0, wavePhase) * shoaling;
    colour = mix(colour, skyMirrored * 1.05, waveBack * 0.5 * max(waterHides, waveBack * 0.32));
    // (nothing is drawn here in the last hand's depth: the sand shader draws the foam there, since only it knows
    // exactly where the ground's own triangles meet the water)
    float breaksAtDepth = 0.1 + 0.26 * min(waveSize, 1.8);
    float broken = 1.0 - smoothstep(0.6, 1.15, depthOverSand / breaksAtDepth);
    windFoam = max(windFoam, lagFoam(secondsSinceCrest, waveSize,
      lagSecondsInADot(depthOverSand, max(length(pixelStepX), length(pixelStepY)))) * broken * smoothstep(0.10, 0.2, depthOverSand));
  }
}
#endif
