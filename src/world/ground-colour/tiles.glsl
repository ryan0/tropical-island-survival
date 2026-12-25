// The ground's big tiles, pictures of what lies on it seen from above: how each is read, how much of a spot its things
// cover, and how they are lit.
//
// They are coral gravel and rubble, the trees' litter and the sea's wrack, creepers and seedlings (ground-tiles.ts), loose
// dry sand's relief (ground-tiles/sand-tile.ts), and the reef's hard floor and lived-in sand (sea-bed/sea-bed-picture.ts).
// Where the browser can, they are the layers of one picture: a shader may read 13 pictures on the phone, and with them
// apart the ground's read 16 (ground-tile-layers.ts). Each is read through its function here and nowhere else. Two that are
// never wanted at one place share a function, so that both cost one reading: litter and wrack, the reef's floor and dry sand.
#ifdef GROUND_TILES_LAYERED
// (as a plain picture is read, where nothing is said: this kind has to be told)
precision lowp sampler2DArray;
uniform sampler2DArray uGroundTiles;
vec4 gravelTileAt(vec2 at, float softer) { return texture(uGroundTiles, vec3(at, GRAVEL_LAYER), softer); }
vec4 litterTileAt(vec2 at, bool isWrack, float softer) {
  return texture(uGroundTiles, vec3(at, isWrack ? WRACK_LAYER : LITTER_LAYER), softer);
}
vec4 lowPlantsTileAt(vec2 at) { return texture(uGroundTiles, vec3(at, LOW_PLANTS_LAYER)); }
vec4 bedAt(vec2 at, bool isSeaFloor, float softer) {
  return texture(uGroundTiles, vec3(at, isSeaFloor ? SEA_BED_LAYER : SAND_LAYER), softer);
}
#else
uniform sampler2D uGravelTile;
uniform sampler2D uLitterTile;
uniform sampler2D uLowPlantsTile;
uniform sampler2D uSeaBed;
vec4 gravelTileAt(vec2 at, float softer) { return texture2D(uGravelTile, at, softer); }
vec4 litterTileAt(vec2 at, bool isWrack, float softer) { return texture2D(uLitterTile, at, softer); }
vec4 lowPlantsTileAt(vec2 at) { return texture2D(uLowPlantsTile, at); }
vec4 bedAt(vec2 at, bool isSeaFloor, float softer) {
  return isSeaFloor ? texture2D(uSeaBed, at) : vec4(0.5, 0.5, 0.5, 0.0);
}
#endif

// A place on the ground as the sea bed's picture is laid: turned, so that it never repeats in step with the
// stones' picture.
vec2 laidTurned(vec2 p) {
  return vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6);
}
// (and a slope read from it, back in the world's own directions)
vec2 laidTurnedBack(vec2 slope) {
  return vec2(slope.x * 0.8 - slope.y * 0.6, slope.x * 0.6 + slope.y * 0.8);
}

// How much of a spot the things in a ground tile cover (ground-tiles.ts). tile: the tile as read there, whose alpha
// is each thing's rank, so that the higher the threshold the fewer show. amount: how thickly they lie, 0 (none) to
// 1 (as thick as the tile was painted). fullCover: the share of the tile its things cover when all show. farOff: 0
// near the eye, where single things show, to 1 where the picture has blurred to its average and only how much
// there is of it can be told. (A thing shows whole or not at all, but for those whose rank lies within a
// thirtieth of the threshold: with much more, one leaf in a dozen lay on the sand as a grey ghost of itself.)
float coverOf(vec4 tile, float amount, float fullCover, float farOff, float softer) {
  float threshold = 1.0 - amount;
  float things = smoothstep(threshold - softer, threshold + 0.03 + softer, tile.a);
  return mix(things, amount * fullCover, farOff) * step(0.004, amount);
}
// The rank above which the things of a tile show where they lie so thickly, and what the margins about it are multiplied by:
// the stones', whose ranks go by equal steps, and all others', whose ranks go by equal ratios (ground-tiles/thing-ranks.ts).
vec2 stonesShowFrom(float amount) { return vec2(1.0 - amount, 1.0); }
vec2 thingsShowFrom(float amount) { return vec2(exp2(-THINGS_RANKS_OCTAVES * amount)); }

// The same with its things' outlines smooth. showFrom: one of the above. inADot is how much the tile's alpha changes over a dot
// there (howFastItChanges). Cut all or nothing, dot by dot, a fallen leaf a few steps off was a stack of little blocks, and
// crawled as the eye went by.
// (Hardly any lower than the threshold: a thing left out would show as an outline of itself.)
const float OUTLINE_BELOW = 0.08;
float howFastItChanges(vec4 tile) {
  return min(0.5 * fwidth(tile.a), 0.4);
}
float coverOfThings(vec4 tile, float inADot, vec2 showFrom, float amount, float averageCover, float farOff) {
  float things = smoothstep(showFrom.x - min(inADot, OUTLINE_BELOW * showFrom.y), showFrom.x + 0.03 * showFrom.y + inADot, tile.a);
  return mix(things, averageCover, farOff) * step(0.004, amount);
}

// The average cover of things that gather in clumps with gaps between, for where they have blurred to it. clump: how high this
// spot stands among the clumps, 0 to 1 (rankOfClump). (Averaged evenly, a mat of creepers from the air was an olive stain.)
const float CLUMPS_EDGE = 0.22;
float coverInClumps(float amount, float fullCover, float clump) {
  return fullCover * smoothstep(1.0 - amount - CLUMPS_EDGE, 1.0 - amount + CLUMPS_EDGE, clump);
}

// A pattern made of noise as clumps to gather things by: spread over 0 to 1, for noise added up keeps near its middle;
// and all of it at its middle where one dot takes in cells of it (so many to a metre).
float rankOfClump(float pattern, float cellsAMetre) {
  return mix(0.5, smoothstep(0.24, 0.76, pattern), patternShown(cellsAMetre));
}

// How much of a spot lies in the shadow of the things in a ground tile: tileSunward is the tile a shadow's length towards the
// sun, read SHADOWS_SOFTER steps down its mipmaps. (Cut out as sharply as the thing itself, a shadow was a grey copy of it
// lying beside it, as under a sticker.)
const float SHADOWS_SOFTER = 1.6;
const float SHADOWS_EDGE = 0.3;
float inShadowOfThings(vec4 tileSunward, vec2 showFrom, float amount) {
  return smoothstep(showFrom.x - SHADOWS_EDGE * showFrom.y, showFrom.x + SHADOWS_EDGE * showFrom.y, tileSunward.a)
    * step(0.004, amount);
}

// How a thing lying on the ground is lit against the sun. relief: how much more of this spot its picture covers
// than of the spot a shadow's length towards the sun, -1 to 1: above nothing on a thing's sunward edge, which
// catches the light, and below it on the ground behind a thing, in its shadow. strength: 0 to 1. Returns what to
// multiply the colour by.
float litAgainstSun(float relief, float strength) {
  return 1.0 + strength * (0.12 * max(relief, 0.0) + 0.32 * min(relief, 0.0));
}
