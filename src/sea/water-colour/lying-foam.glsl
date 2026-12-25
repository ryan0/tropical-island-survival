// The foam lying on the sea, from its picture (foam-picture.ts).
//
// Sets waveFoam: the foam the waves have made, which white-water.glsl adds to and foam.glsl draws; foamLyingHere, what of
// it the picture has; bubblesInWater; laceFrom, where the lace it is drawn in was made; and carriedBy, how far the water
// has brought it since.

// (thick here, 0 to 1; how full of bubbles the water is; and where the lace that it is drawn in was made: the water
// has carried it from there. The picture has no mipmaps: it may be read anywhere.)
float waveFoam = vWaveState.x;
float bubblesInWater = waveFoam;
vec2 laceFrom = xz;
float foamLyingHere = 0.0;
#ifdef WATER_KEEPS_FOAM
float restsAt = length(vWaterAtRest);
float restsOffshore = restsAt - oceanShoreRadius;
vec2 outOverSea = vWaterAtRest / restsAt;
vec4 lyingFoam = texture2D(uFoam, foamPicturePlace(directionFromCentre, restsOffshore))
  * heldByFoamPicture(directionFromCentre, restsOffshore);
foamLyingHere = lyingFoam.r;
waveFoam = max(waveFoam, foamLyingHere);
bubblesInWater = max(bubblesInWater, lyingFoam.g);
vec2 carriedBy = lyingFoam.b * vec2(-outOverSea.y, outOverSea.x) + lyingFoam.a * outOverSea;
laceFrom -= carriedBy;
#endif
