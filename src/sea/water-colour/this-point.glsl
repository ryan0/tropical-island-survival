// Where this point is: from the eye, from the atoll's centre, and from the shores.
//
// Sets xz, how that changes from one dot to the next (pixelStepX and pixelStepY), toCamera, cameraDistance and
// towardsCamera, directionFromCentre and distanceFromCentre, oceanShoreRadius, reefsShare and landsWidth.

vec2 xz = vWaterPosition.xz;
// (the metres of sea from one pixel to the next)
vec2 pixelStepX = dFdx(vWaterPosition.xz);
vec2 pixelStepY = dFdy(vWaterPosition.xz);
vec3 toCamera = cameraPosition - vWaterPosition;
float cameraDistance = length(toCamera);
vec3 towardsCamera = toCamera / cameraDistance;
float directionFromCentre = atan(xz.y, xz.x);
float distanceFromCentre = length(xz);
// The shore in this direction: how far from the centre the ocean's shoreline lies, the reef's share of its full
// width, and the land's width. Read from a picture of them round the atoll, where every dot of water used to
// work out their eight sines. (The picture has no mipmaps: it may be read anywhere.)
#ifdef WATER_SHORE_FROM_PICTURE
vec4 shoreRound = texture2D(uShoreRound, vec2(directionFromCentre / FULL_TURN + 0.5, 0.5));
float oceanShoreRadius = shoreRound.r + SHORE_ROUND_FROM;
float reefsShare = shoreRound.g;
float landsWidth = shoreRound.b;
#else
float oceanShoreRadius = islandR(directionFromCentre);
float reefsShare = reefShare(directionFromCentre);
float landsWidth = landW(directionFromCentre);
#endif
