// The land's stones: a band of rubble at the back of the beach, where storms leave it, and inland banks of gravel with
// sand between. There are none on a path. (Nor any single stones from this picture between the banks: flat as they are,
// each was a grey ghost or a white chip. The bits on open sand are the loose sand's own, which stand up from it.)
//
// Included by dry-land.glsl.

// How thickly they lie, from 0 to 1, as thick as the picture was painted: in a bank inland; in the band of rubble.
const vec2 STONES = vec2(0.97, 0.9);
// The band of rubble comes in between these values of its broad pattern: far apart, so that it runs out into the sand
// over a couple of steps.
const vec2 RUBBLE_BAND = vec2(0.4, 0.7);
// A bank of gravel comes in between these values of the land's broad pattern (-1 to 1): the higher, the less of the islet
// is gravel and the more of it sand.
const vec2 GRAVEL_BANKS = vec2(0.0, 0.45);
// Towards a bank's edge the stones thin out in clusters, by the crumb of the ground: how far it takes them up and down.
// (Thinned by the bank's own broad pattern alone, a bank was one rounded patch with an edge a hand wide.)
const float STONES_GATHER = 0.7;

// The picture's colours are multiplied by the first of these in a bank: grey, and warm, for it is bits of the same coral
// as the sand (with no warmth in it, it was asphalt wherever the sky lit it and not the sun). And by the second where a
// stone lies by itself on sand, bleached nearly as pale as the sand: as dark as the bank's, a scatter of stones was a
// leopard's coat. A stone that lies in soil is stained by it.
const vec3 GRAVEL_TINT = vec3(1.02, 1.0, 0.955);
const vec3 LONE_STONE_TINT = vec3(0.95, 0.94, 0.925);
const vec3 STONE_IN_SOIL = vec3(0.72, 0.69, 0.64);
// (At a bank's edge, where they lie one by one, their shadow is this share of the bank's.)
const float LONE_STONES_SHADOW = 0.65;
// How round a stone stands in the sun: how strongly its picture's own light and dark say so, and the most either side
// takes or gives; and how deep the pores of dead coral show in it, near the eye.
const float STONES_ROUND = 1.0;
const float STONES_FAR_SIDE = 0.38;
const float STONES_SUNLIT_SIDE = 0.1;
const float STONES_PORES = 3.0;

float rubbleBand = smoothstep(0.95, 1.3, layerHeight) * smoothstep(RUBBLE_BAND.x, RUBBLE_BAND.y, groundFbm(xz * 0.5 + 13.0))
  * (1.0 - inland);
float gravelBanks = smoothstep(GRAVEL_BANKS.x, GRAVEL_BANKS.y, broadWaves + patchy * 1.2);
float stones = max(rubbleBand * STONES.y, inland * STONES.x * gravelBanks);
stones *= (1.0 - onPath) * (1.0 - wrack);
float atBanksEdge = smoothstep(0.0, 0.2, stones) * (1.0 - smoothstep(0.7, 1.0, stones));
stones = clamp(stones + STONES_GATHER * (crumb - 0.5) * atBanksEdge, 0.0, 1.0);
vec2 stonesFrom = stonesShowFrom(stones);
float stoneCover = coverOfThings(gravelTile, gravelInADot, stonesFrom, stones,
  coverInClumps(stones, GRAVEL_FULL_COVER, clump), thingsBlur);
float stonesTowardsSun = inShadowOfThings(gravelTileSunward, stonesFrom, stones);
// (Thickest, it is the whole bed as painted, grit and all; and there a stone's rank stands for its height. Its edge is
// broken by the crumb of the ground: cut off by the amount alone, a bank ended as a stain does.)
float wholeBed = smoothstep(0.82, 0.98, stones + 0.8 * (crumb - 0.5));
float stoneRelief = mix(stoneCover - stonesTowardsSun, BED_RELIEF * (gravelTile.a - gravelTileSunward.a),
  wholeBed);
stoneCover = max(stoneCover, wholeBed);
float inABank = smoothstep(0.45, 0.9, stones);
vec3 loneStoneTint = LONE_STONE_TINT * mix(vec3(1.0), GROVE_SAND, max(inland, 0.6 * backOfBeach));
vec3 stoneTint = mix(loneStoneTint, GRAVEL_TINT, inABank) * mix(vec3(1.0), STONE_IN_SOIL, soilCover);
// (A stone's picture is light on top and darker down its sides: where it darkens towards the sun is its sunlit side, and
// where it lightens, its far one. And near the eye it is pocked as dead coral is, by the sand's finest picture.)
float roundness = clamp(STONES_ROUND * (gravelTile.g - gravelTileSunward.g), -STONES_FAR_SIDE, STONES_SUNLIT_SIDE) * sunOnThings;
float pores = STONES_PORES * clamp(sandsGrain, -0.08, 0.04)
  * (1.0 - smoothstep(SAND_GRAINS_BETWEEN.x, SAND_GRAINS_BETWEEN.y, groundInADot));
ground = mix(ground, gravelTile.rgb * stoneTint * (1.0 + roundness + pores), stoneCover);
sunOnSlopes *= 1.0 - stoneCover;
ground *= litAgainstSun(stoneRelief, sunOnThings * mix(LONE_STONES_SHADOW, 1.0, inABank));
