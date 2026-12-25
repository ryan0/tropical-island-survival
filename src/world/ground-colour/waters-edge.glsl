// What the water's edge does to the sand: wet and damp sand, the swash on the ocean's beach (swash-on-sand.glsl), and the
// film of water, the small breakers' sheets and their foam on the lagoon's. The sand draws the last hand's depth of the
// water, and not the sea's own shader, for only this one knows just where the ground meets the water.
//
// It reaches from WETTED_FROM (lower where the lagoon's waves are up) to WETTED_TO and no further (isByWatersEdge):
// outside that band every part of it comes to exactly nothing, and none of it is worked out. Most of the ground is
// outside it.
//
// Goes by what the parts before it set, and by lagwave.glsl. Changes sand and sunOnSlopes; adds the sky that wet sand
// mirrors to three.js's totalEmissiveRadiance.

// The highest a lagoon wave can run up the sand, as a height.
const float LAGOON_RUN_UP = 0.42;
// A film of water is not as bright a mirror as still water: so much of the sky at its edge comes off it.
const float SKY_IN_WET_SAND = 0.92;

if (isByWatersEdge) {
  // How strongly a film of water mirrors the sky at the slant it is seen at, and what sky. (To an eye in the air. To one
  // under water it is sand like any other: the beach met the surface in a dark blue band.)
  float grazing = (1.0 - clamp(normalize(toCamera).y, 0.0, 1.0)) * (1.0 - uUnderWater);
  vec3 skyInWetSand = skyInWater(uSkyHorizon, uNight);

  // The lagoon's small waves, as far as what is drawn after the ocean's swash goes by them:
  float lapHeight = 0.0;        // how high the water's film reaches up the sand at this moment
  float sheetRunningUp = 0.0;   // the sheet is still running up (its edge foams)
  float waveFoam = 0.0;         // how much foam the wave that last came in has left
  float waveLight = 0.0;        // the light the waves throw on the sand under them

  // The lagoon laps at its sand. (The ocean's beach is wetted by its swash, below, where the browser can keep that.)
  #ifdef SWASH_KEPT
  bool isLappedAt = lagoonSide > 0.0;
  #else
  const bool isLappedAt = true;
  #endif
  if (isLappedAt) {
    // Soaked sand is dark, tan and packed flat. Damp sand, above it, is still drying, in patches. Both fade out just below
    // the waterline: wet sand is dark in the air, and seen through water the same sand is bright again.
    float aboveWaterline = smoothstep(-0.3, 0.0, height);
    float dampPatches = groundNoise(xz * 1.3) - 0.5;
    #ifdef SWASH_KEPT
    float soaked = 0.0;
    float damp = 0.0;
    #else
    float soaked = (1.0 - smoothstep(0.03, 0.30, height + zoneWander * 0.14)) * aboveWaterline;
    float damp = (1.0 - smoothstep(0.22, 0.60, height + zoneWander * 0.28 + dampPatches * 0.16)) * aboveWaterline;
    #endif

    // The lagoon's edge has no swash: only a film of water that laps a hand's breadth up the sand and slides back. So there
    // the wet sand is a narrow strip (and paler), and lapHeight is how high the film reaches at this moment.
    float slowLap = 0.028 * sin(uTime * 1.25 + 6.0 * groundNoise(xz * 0.13));
    float quickLap = 0.012 * sin(uTime * 2.7 + xz.x * 0.9 + xz.y * 0.7);
    float lapUnevenness = 0.02 * (groundNoise(xz * 0.9) - 0.5);
    lapHeight = 0.035 + slowLap + quickLap + lapUnevenness;

    // From a medium wind up, small waves break on the lagoon's beaches (lagwave.glsl; sea/water-colour/lagoon-shore-waves.glsl
    // draws them on the water). Each runs up the sand as a sheet with a foaming edge, a hand or two high, and slides back
    // before the next: then lapHeight is that sheet's edge, and the sand is wet as high as the biggest of them reach.
    float shoreWaves = lagoonSide > 0.01 ? lagExposure(xz) : 0.0;
    if (shoreWaves > 0.003 && height > WETTED_FROM - lagHi() && height < 0.5) {
      vec3 wave = lagWave(xz, -height, uTime);
      float sinceCrest = wave.x;
      float waveSize = wave.y;
      float nextWaveSize = wave.z;
      float wavePhase = sinceCrest / LW_T;   // 0 as a crest comes in, 1 as the next one does
      float crestJustIn = waveSize * (1.0 - smoothstep(0.0, 0.12, wavePhase));

      // (in a high wind the waves stand up, and the sun through them falls on the sand as moving bands: bright under a
      // crest, where the water gathers the light like a lens, dim under its face)
      float nextCrest = smoothstep(0.93, 1.0, wavePhase) * 0.9;
      float nextFace = smoothstep(0.72, 0.9, wavePhase) * (1.0 - smoothstep(0.9, 0.95, wavePhase)) * 0.55;
      float bands = crestJustIn * 0.9 + nextWaveSize * (nextCrest - nextFace);
      float shallowEnough = 1.0 - smoothstep(0.5, 1.4, -height);
      float deepEnough = smoothstep(0.03, 0.2, -height);
      waveLight = lagHi() * lagEx(xz) * shallowEnough * deepEnough * bands;

      // (how far a wave runs up differs along the beach, higher here and lower a few steps on, and its edge is never
      // straight; in a high wind the big ones reach a foot up: a step and a half of sand)
      float strength = min(shoreWaves, 1.0);
      float alongBeach = 0.55 + 0.9 * groundNoise(xz * 0.7 + 3.0);
      float runUp = LAGOON_RUN_UP * (1.0 - exp(-0.2 * waveSize * alongBeach * shoreWaves / LAGOON_RUN_UP));
      float sheetTop = runUp * smoothstep(0.0, 0.3, wavePhase);   // as far as the sheet has got
      float sheetEdge = sheetTop * (1.0 - smoothstep(0.3, 0.95, wavePhase));
      float edgeWobble = 0.02 * (groundNoise(xz * 3.1) - 0.5);
      float edgeDrop = 0.03 * (nextWaveSize * smoothstep(0.7, 1.0, wavePhase) + crestJustIn);
      lapHeight = lapHeight * (1.0 - 0.6 * strength) + sheetEdge + strength * (edgeWobble - edgeDrop);

      // (the foam comes up the sand with the sheet's edge: none above where that has got to)
      float reach = 1.0 - smoothstep(-0.004, 0.006, height - 0.01 - sheetTop);
      float breakerSize = waveSize * shoreWaves;
      float bigEnough = smoothstep(0.06, 0.28, breakerSize);
      sheetRunningUp = bigEnough * smoothstep(0.0, 0.08, wavePhase) * (1.0 - smoothstep(0.25, 0.6, wavePhase));
      waveFoam = lagFoam(sinceCrest, breakerSize, lagSecondsInADot(-height, groundInADot)) * reach;
    }
    float lagoonSoakedHeight = height + zoneWander * 0.03;
    float lagoonSoaked = 1.0 - smoothstep(0.07 + 0.10 * shoreWaves, 0.14 + 0.13 * shoreWaves, lagoonSoakedHeight);
    soaked = mix(soaked, lagoonSoaked * aboveWaterline, lagoonSide);
    float lagoonDampHeight = height + zoneWander * 0.10 + dampPatches * 0.08;
    float lagoonDamp = 1.0 - smoothstep(0.10 + 0.12 * shoreWaves, 0.28 + 0.14 * shoreWaves, lagoonDampHeight);
    damp = mix(damp, lagoonDamp * aboveWaterline, lagoonSide);

    float dampShows = damp * (0.6 + 0.4 * smoothstep(0.3, 0.7, groundNoise(xz * 0.4 + 21.0)));
    vec3 dampTint = mix(vec3(1.0), vec3(0.955, 0.94, 0.91), dampShows);
    vec3 soakedColour = mix(vec3(0.92, 0.895, 0.85), vec3(0.945, 0.925, 0.89), lagoonSide);
    vec3 soakedTint = mix(vec3(1.0), soakedColour, soaked);
    sand *= dampTint * soakedTint;

    // Soaked sand is glossy: at a low angle it mirrors the sky a little.
    sand = mix(sand, skyInWetSand * 0.80, soaked * smoothstep(-0.02, 0.06, height) * grazing * grazing * grazing * 0.38);
  }

  #ifdef SWASH_KEPT
  if (lagoonSide < 0.99) {
    // (Below the still sea that reading is of the floor's own picture: the grains have gone by there, or it drew a line.)
    float grainsOfWetSand = isSeaFloor ? 0.0 : (bedFinely.b - 0.5) * smoothstep(0.0, 0.05, height);
    vec3 withSwash = sandWithSwash(sand, grainsOfWetSand, xz, height, shoreRound.a, roundTheShore, metresOffshore,
      xz / max(length(xz), 1e-3), normalize(toCamera), towardsSun, uDaylight);
    float drawnBySwash = (1.0 - lagoonSide) * smoothstep(WETTED_FROM, WETTED_FROM + 0.2, height);
    sand = mix(sand, withSwash, drawnBySwash);
    totalEmissiveRadiance += SKY_IN_WET_SAND * skyInWetSand * skyInSwash * drawnBySwash;
    // (what the swash has wetted it has washed flat)
    wettedBySwash *= drawnBySwash;
    sunOnSlopes *= 1.0 - wettedBySwash;
  }
  #endif

  if (lagoonSide > 0.01) {
    // Under the film the sand shows clear but a touch cooler, and glassier; at the film's leading edge a thin broken
    // thread of white (broken along the shore and in time, so that it never reads as a drawn line).
    // (The film is painted from the lapping edge down to where the water proper starts to show, 20 to 30 cm under the still
    // level: without that the first metre of water looks like dry sand.)
    float belowLap = 1.0 - smoothstep(lapHeight - 0.004, lapHeight + 0.004, height);
    float film = belowLap * smoothstep(-0.32, -0.2, height) * lagoonSide;
    sand = mix(sand, sand * vec3(0.90, 0.94, 0.95), film * 0.8);
    sand = mix(sand, skyInWetSand * 0.85, film * grazing * grazing * 0.36);
    float lace = max(lightNet, turnedLightNet);
    float rimWidth = mix(0.009, 0.02, sheetRunningUp);
    float onRim = exp(-pow((height - lapHeight) / rimWidth, 2.0));
    float brokenThread = smoothstep(0.42, 0.66, groundNoise(vec2(xz.x + xz.y, xz.x - xz.y) * 1.7 + uTime * 0.15));
    float foamingEdge = 0.45 + 0.55 * smoothstep(0.2, 0.6, lace);
    float rim = onRim * mix(brokenThread, foamingEdge, sheetRunningUp) * lagoonSide;
    sand = mix(sand, vec3(0.96, 0.97, 0.97), rim * mix(0.26, 0.9, sheetRunningUp) * (0.35 + 0.65 * uDaylight));
    // The foam of a broken wave, on the sheet running up the sand and in the last hand's depth of water: white where
    // fresh, then lace.
    if (waveFoam > 0.01) {
      float lacePattern = lace * 0.7 + 0.3 * groundNoise(xz * 2.3 + uTime * 0.2);
      float foamDepth = 1.0 - smoothstep(0.10, 0.2, -height);
      float foam = smoothstep(0.9 - waveFoam, 1.1 - waveFoam, lacePattern) * film * foamDepth;
      sand = mix(sand, vec3(0.90, 0.95, 0.95), film * waveFoam * 0.3);   // (the sheet itself is milky with bubbles)
      sand = mix(sand, vec3(0.97, 0.98, 0.98), foam * 0.9 * (0.35 + 0.65 * uDaylight));
    }
  }
  sand *= 1.0 + 0.3 * waveLight * uDaylight;   // (the light the lagoon's shore waves throw on the sand under them)
}
