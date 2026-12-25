// How far this is the lagoon's water, and the gap that its flat sheet leaves for the band of small waves at its shore.
//
// Sets inLagoon.

// The lagoon's shore band reaches this far out into the lagoon, a little short of its mesh's last row
// (waterConfig.lagoonShoreBand.rows: change them together).
const float BAND_OUT_INTO_LAGOON = 13.0;
// The two lap by so much (m): their corners do not fall together, and in a wind slits stood open between them.
const float BAND_LAPS_LAGOON = 2.5;
// And there is none of it so near the inlet's middle (m), where there is no beach.
const float BAND_KEEPS_FROM_INLET = 28.0;
// (The sandbank in the lagoon is a round island SANDBANK_RADIUS across from its middle: island.glsl.)

#ifdef WATER_IS_LAGOON
// (none of it at the inlet, all of it out of reach of what comes in there)
float inLagoon = lagoonIsClosedIn(distance(xz, LAGOON_INLET), metresInLagoon(oceanShoreRadius, distanceFromCentre));
// In a high wind small waves stand up on the lagoon's beaches, in a mesh of their own (lagoon-shore-band.ts, IS_SHORE_BAND
// = 1; lagoon-shore-band.vert.glsl lifts it): a strip from BAND_UP_BEACH up the beaches (and the sandbank's) to
// BAND_OUT_INTO_LAGOON out, drawn within BAND_SHOWN_WITHIN of the eye. Where it is drawn the flat sheet leaves a gap for it;
// and the band draws nothing outside that.
#ifdef WATER_LEAVES_SHORE_BAND
// (landward: metres on the land side of the water's edge, of the lagoon's own shore or of the sandbank's,
// whichever is nearer)
float landwardOfLagoonShore = distanceFromCentre - oceanShoreRadius + landsWidth;
float landwardOfSandbankShore = SANDBANK_RADIUS - length(xz - vec2(sandbankX(), sandbankZ()));
float landward = max(landwardOfLagoonShore, landwardOfSandbankShore);
float laps = BAND_LAPS_LAGOON * (1.0 - IS_SHORE_BAND);
float inBand = step(laps - BAND_OUT_INTO_LAGOON, landward) * step(landward, BAND_UP_BEACH)
  * step(BAND_KEEPS_FROM_INLET + laps, distance(xz, LAGOON_INLET))
  * step(cameraDistance, BAND_SHOWN_WITHIN);
if (abs(inBand - IS_SHORE_BAND) > 0.5) discard;
#endif
#else
const float inLagoon = 0.0;
#endif
