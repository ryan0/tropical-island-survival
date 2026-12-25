// How deep the water is here, and as how deep it is coloured.
//
// Sets waterDepth, depthOverSand in the lagoon, liftOverSea, hasFloor, depthRound (the depth averaged over some metres
// round) and colouredAsDeep, the share of its own depth that it is coloured by.

// How far water's colour goes by its depth averaged round about, and not its own.
const float DEPTH_SPREADS = 0.8;

// (under the far sea the floor lies as deep as the ground ever goes)
float waterDepth = vWaterPosition.y + SEA_FLOOR_DEPTH;
if (IS_FLAT_SHEET < 0.5) waterDepth = vWaterPosition.y - groundHeightAt(xz);
#ifdef WATER_IS_LAGOON
// the depth of still water over the sand, whatever stands on it
float depthOverSand = waterDepth - (vWaterPosition.y - uSeaLevel);
#endif
// Where the floor falls away suddenly the water's colour does not: light spreads sideways in water, so the deep
// water beside a shallow bank is lit by the bank, and the bank's edge is tinted by the deep beside it. So water
// more than a little deep is coloured by its depth averaged over some metres round (the waves' picture of the
// floor, sea-floor-pictures.ts). (Not the far sea, whose floor is not drawn. This is the water's own colour
// only: how much it hides goes by the depth of the very thing behind it: what-it-hides.glsl.)
float liftOverSea = vWaterPosition.y - uSeaLevel;

float hasFloor = 1.0 - IS_FLAT_SHEET;
// (Under the far sea there is no floor to ask after: nothing is read there. The picture has no mipmaps, so it
// may be read inside this branch.)
// (The colour once went by the depth further on along the line of sight as well, for a low eye, as if the line
// ran on straight under the surface. It does not: it is bent steeply down, and what is seen through a spot of
// the surface lies nearly under it. By that rule the shallows of a shore that falls away steeply were the
// colour of the deep beyond: a dark line along the lagoon islet's beach.)
float depthRound = waterDepth;
if (hasFloor > 0.5) depthRound = texture2D(uSeaFloor, xz / SEA_PICTURE_SPAN + 0.5).z + liftOverSea;
float lightSpreads = DEPTH_SPREADS * smoothstep(0.2, 1.0, waterDepth) * hasFloor;
float colouredAsDeep = mix(1.0, max(depthRound, 0.2) / max(waterDepth, 0.2), lightSpreads);
