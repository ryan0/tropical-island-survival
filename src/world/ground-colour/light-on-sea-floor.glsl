// The light that reaches the sea floor: dimmer, and without its red, the deeper it lies (light-under-sea.glsl), and gathered
// by the ripples into a net (light-net.glsl). That is all of the water that the floor draws on itself: what the water
// between it and an eye does to the look of it is the sea's surface's to draw, for an eye above (water-veil.glsl), and the
// fog's, for an eye under water.
//
// Changes diffuseColor; sets netOfLight and shadowFilledIn (shaders/sunlight-under-water.ts).

// How much of the net there is out on the ocean's reef, against the middle of the lagoon.
const float NET_ON_OUTER_REEF = 0.45;

// The strip the waves run up and drain off (down to 20 cm below the still sea) is bare sand half the time, so the
// underwater look starts below it: standingDepth is the depth of the water that is always there.
// (with the sea drained, uDebugMode 5, the ground is drawn as if no water stood over it)
float standingDepth = max(waterDepth - SEA_TINT_STARTS, 0.0) * step(uDebugMode, 4.5);
diffuseColor.rgb *= lightLeftUnderSea(standingDepth, 1.0, uUnderWater);

// Ankle-deep water is too thin to bend the light into a net, so it fades in between 10 and 80 cm; and where the swell breaks,
// the surface is too broken and foamy to focus anything (the water shader also clouds the floor under foam).
float fadeIn = smoothstep(0.1, mix(0.8, 0.45, lagoonSide), standingDepth);
float lagoonShallows = 1.0 + 0.35 * lagoonSide * (1.0 - smoothstep(0.5, 2.5, standingDepth));
float fadeWithDepth = exp(-waterDepth * 0.28);
float surfBand = smoothstep(33.0, 40.0, metresOffshore) * (1.0 - smoothstep(50.0, 58.0, metresOffshore));
float surfZone = surfBand * openSea(directionFromCentre);
float notInSurf = 1.0 - 0.7 * surfZone;
float nearCentre = mix(NET_ON_OUTER_REEF, 1.0, exp(-length(groundPoint) * 0.012));
float netLight = lightOfNet(smallWaves, lightNetRead, turnedLightNetRead, standingDepth,
  exp(-cameraDistance * 0.03))
  * fadeIn * lagoonShallows * netInWind(uWind) * fadeWithDepth * notInSurf * uDaylight * nearCentre
  // (and the bright and dark lines a wader's own wake throws: shaders/shared/wake-shape.glsl)
  + wakeLightAt(xz, standingDepth) * uDaylight;
// (It is the sun's light: the sun alone is brightened by it, so that it is gone in a shadow, and under a cloud.)
netOfLight = netLight * sunThroughCloudHere;
shadowFilledIn = shadowFilledAt(standingDepth);
