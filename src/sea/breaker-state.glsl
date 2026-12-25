// How the groundswell's wave breaks at a spot, for the breaker's own mesh (breaker.vert.glsl) and for the picture of
// the foam (foam-picture.frag.glsl): asked of the sea's own wave model (waveOfTrain, in waves.glsl), so that all agree
// how high the wave stands and how far its breaking has gone.
//
// Needs waves.glsl, and the defines MAIN_SWELL_TOWARDS, MAIN_SWELL_PERIOD, MAIN_SWELL_SIZE, MAIN_SWELL_VARIETY and
// MAIN_SWELL_CAN_PLUNGE (water-materials.ts).
// RULES (docs/DEVICE_NOTES.md) as for waves.glsl.

// (the stage of its breaking at its crest; how far the breaker's mesh may shape it, 0 to 1; its height from trough to
// crest; how heavy it breaks, 0 to 1). `onShore` 1: of its second breaking, on the sand (crest-place.glsl).
vec4 breakingAt(vec2 p, float t, float onShore) {
  float th = atan(p.y, p.x);
  float ground = shoreH(p.x, p.y);
  float offBeach = offBeachOf(ground);
  vec4 seaFloor = texture2D(uSeaFloor, p / SEA_PICTURE_SPAN + 0.5);
  vec4 sinceCrossings = texture2D(uBreakTimes, p / SEA_PICTURE_SPAN + 0.5);
  float fullSize = MAIN_SWELL_SIZE * uSwellStrengths.x * swellReaching(th, offBeach)
    * swellComesRound(th, MAIN_SWELL_TOWARDS) * alongShoreSwing(th, t, MAIN_SWELL_VARIETY);
  float turns = (t - dot(p, MAIN_SWELL_TOWARDS) / OPEN_SEA_SPEED - seaFloor.x) / MAIN_SWELL_PERIOD + 0.5;
  return waveOfTrain(turns, fullSize, MAIN_SWELL_PERIOD, MAIN_SWELL_VARIETY, MAIN_SWELL_CAN_PLUNGE, seaFloor.w, th,
    seaFloor.z, seaFloor.z, sinceCrossings, siteAt(seaFloor.z, ground, offBeach), mix(THE_BREAKING, THE_SHORE_BREAKING, onShore));
}
