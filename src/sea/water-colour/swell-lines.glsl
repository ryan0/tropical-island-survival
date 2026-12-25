// The far swell's lines, shaded on water that no mesh moves. (functions/swell-lines.glsl has one line of each.)
//
// Goes by lagoon.glsl, ripples.glsl and wind-on-water.glsl. Tilts surfaceSlope; sets swellLineSide.

// The shaded lines of the far swell go as a dot of the screen comes to be between so many metres long.
const vec2 SWELL_LINES_TOO_THIN = vec2(3.0, 9.0);

// Out beyond the reef the sea rolls in as long low lines. Out there they are not modelled, only shaded - each line
// tilts the surface a little towards the island on its face and away on its back, which is what makes swell show
// as dark and light bands. The shading takes over where the modelled waves fade out, past the drop-off, and fades
// away far out. First the swells that break on the reef (waves.glsl), before they have grown, by the wave model's
// own clock; then, further out, shorter lines of the open sea's own, as rings round the island. All are wobbled a
// little far out so that the lines are not ruled.
// (+1 on a line's face, -1 on its back)
float swellLineSide = 0.0;
// (The two meshes the waves move end short of there: they are compiled without this.)
#ifndef WATER_STANDS_STEEP
float swellMetresOffshore = mix(metresOffBeach, distanceFromCentre - oceanShoreRadius, IS_FLAT_SHEET);
float swellAlongReef = alongReefBy(swellMetresOffshore, reefsShare);
float pastModelledWaves = smoothstep(WAVE_MESH_FADES_FROM, WAVE_MESH_ENDS, swellAlongReef);
float notFarOut = 1.0 - smoothstep(WAVE_MESH_ENDS + 150.0, WAVE_MESH_ENDS + 470.0, swellAlongReef);
// (Nor where a line is thinner than a few dots of the screen: from high up they were a dark hatching under the horizon.)
notFarOut *= 1.0 - smoothstep(SWELL_LINES_TOO_THIN.x, SWELL_LINES_TOO_THIN.y, max(length(pixelStepX), length(pixelStepY)));
// (strongest on the side the swell comes from, the south; faint in the atoll's lee)
// (the sine of the direction from the centre is how far south this lies, over how far out)
float facingSwell = 0.28 + 0.72 * smoothstep(-0.4, 0.8, xz.y / max(distanceFromCentre, 1e-3));
float wavesOn = abs(uDebugMode - 1.0) < 0.5 ? 0.0 : 1.0;
float swellLines = pastModelledWaves * notFarOut * facingSwell * (1.0 - inLagoon)
  * wavesOn;
if (swellLines > 0.003) {
  float swellWobble = (blotchesLarge - 0.5) * 1.6 * smoothstep(WAVE_MESH_ENDS, WAVE_MESH_ENDS + 55.0, swellAlongReef);
  // (the picture has no mipmaps, so it may be read inside this branch)
  vec4 seaFloorHere = texture2D(uSeaFloor, xz / SEA_PICTURE_SPAN + 0.5);
  vec2 modelledTilt = MODELLED_SWELL;
  // (the open sea's lines keep a clock of their own: the further out, the earlier, coming in at 4.95 m/s)
  float swellTime = uTime + 16.749 + (swellMetresOffshore - 40.0) / 4.95;
  float beyondTheMesh = smoothstep(WAVE_MESH_ENDS, WAVE_MESH_ENDS + 75.0, swellAlongReef);
  float trainSlopes = (WATER_SWELL) * beyondTheMesh;
  float longSwellGrows = smoothstep(WAVE_MESH_ENDS, WAVE_MESH_ENDS + 75.0, swellAlongReef);
  float longSwellHeight = 0.55 + 0.45 * sin(uTime * 0.07 + directionFromCentre * 3.0);
  float longSwellSlope = LONG_SWELL_SLOPE * longSwellGrows * longSwellHeight
    * cos(0.70 * swellTime + 4.0 * directionFromCentre + 1.3 + swellWobble);
  // (uneven along each line: higher here, lower there)
  float unevenAlongLine = swellLines * (0.8 + 0.6 * blotchesLarge);
  vec2 swellTilt = (normalize(xz) * (trainSlopes + longSwellSlope) + modelledTilt) * unevenAlongLine;
  surfaceSlope += swellTilt * 1.4;
  swellLineSide = clamp(dot(swellTilt, normalize(xz)) * 4.5, -1.0, 1.0);
}
#endif
