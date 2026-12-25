// What the waves say of the water here: how it stands, what it is part of, and whether it may carry foam.
//
// Goes by what the vertex shader hands over. Sets sunShows (0 at night), metresOffBeach and reefDistance, waveHeight,
// waveNormal, steep (0 level to 1 upright), overSeaLevel, nearWhiteWater, isLip, ofChop and chopStands.

float sunShows = 1.0 - NIGHT;
float metresOffBeach = vWaveState.y;
// (the same as a distance along the reef, whose zones lie at the same such distances all round: shore.glsl)
float reefDistance = alongReefBy(metresOffBeach, reefsShare);
float waveHeight = vWaveState.z;
vec3 waveNormal = normalize(vWaterNormal);
float steep = clamp(1.0 - waveNormal.y, 0.0, 1.0);
float overSeaLevel = vWaterPosition.y - uSeaLevel;
// Whether this dot can carry foam. The patterns foam is drawn by are read only where it can, which most of the sea cannot:
// read for every dot, they were half of all that the sea's shader reads.
bool nearWhiteWater = false;
bool isLip = false;
#ifdef WATER_STANDS_STEEP
nearWhiteWater = reachesBore(vMainBore) || reachesBore(vOtherBore);
#endif
#ifdef WATER_IS_BREAKER
nearWhiteWater = nearWhiteWater || vWhiteMass.x > 0.0;
isLip = vLip.z > 0.0 || vLip.w > 0.05;
#endif
// How far the wind's chop is the mesh's to draw here, and how high it stands, in its own typical heights.
float ofChop = (1.0 - IS_FLAT_SHEET) * (1.0 - smoothstep(CHOP_IS_MESHES.x, CHOP_IS_MESHES.y, cameraDistance));
float chopStands = vWaveState.w;
