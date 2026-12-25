// How much water the eye looks through.
//
// Sets seenDepth, which the water is coloured by; and wayDown, pathInLift, seesThrough and lightThrough.

// Light comes through a wave's water freely up to the first of these thicknesses (metres), and not at all through
// the second: through more than that the wave is a wall, as deep in colour as the sea behind it. (Only its lip and the
// water just under its crest are thin enough. Let through three metres, it lit the whole of a face, as if dyed.)
const vec2 LIGHT_COMES_THROUGH = vec2(0.4, 2.2);
// And only to an eye whose way on through the water goes down less steeply than this (0 level, 1 straight down): wholly up to
// the first. (The rounded top of a crest is among them. Without it the thinnest of the wave was its darkest.)
const vec2 LIGHT_SEEN_DOWN_TO = vec2(0.30, 0.74);

// Water has one colour rule: its colour and how much it hides go by how much of it the eye looks through. Looking
// down through a flat sea that is the depth. Where a wave tilts the surface towards the eye, the ray runs on
// through the water more nearly level and through more of it, so the water there is deeper in colour and hides
// more: a swell's face is darker than its back, and the foot of a breaking wave is a wall. Where the water has a
// far side - the upper face of a breaking wave, its lip - a ray running level may come out again before it has
// gone down into the sea: then the eye sees the light behind the wave, through however much water that was.
//
// seenDepth is that path as a depth: the depth of flat water that the eye, looking the same way, would see as
// much of. On flat water it is the depth itself, whichever way the eye looks.
vec3 facingNormal = isUndersideOfLip(waveNormal, towardsCamera) ? -waveNormal
  : normalize(waveNormal + towardsCamera * max(EDGE_ON - dot(waveNormal, towardsCamera), 0.0));
vec3 intoWater = refract(-towardsCamera, facingNormal, INTO_WATER);
float wayDown = max(-intoWater.y, 0.02);
float wayAlong = sqrt(max(1.0 - intoWater.y * intoWater.y, 0.0025));
// (how steeply the same ray would go down through a flat sea)
float eyeAbove = clamp(towardsCamera.y, 0.0, 1.0);
float wayDownIfFlat = sqrt(1.0 - INTO_WATER * INTO_WATER * (1.0 - eyeAbove * eyeAbove));
// The water a wave has lifted above the sea around it, and the sea under that. (On the beach the swash is lifted
// too, but it is a film on the sand: only as much water as there is counts as lifted.)
float liftedWater = min(max(vWaterPosition.y - uSeaLevel, 0.0), max(waterDepth, 0.0));
float seaUnderLift = max(waterDepth - liftedWater, 0.0);
// The ray goes down through the lifted water into the sea, unless it comes out of the far side first. If it
// does, and it is running level through no great thickness of water, the eye sees the light behind the wave:
// the sky, and the sun in the water. Otherwise it goes on into the sea beyond, down to the floor.
float pathToSea = liftedWater / wayDown;
float pathToFarSide = vWaterBehind / wayAlong;
float runsLevel = 1.0 - smoothstep(LIGHT_SEEN_DOWN_TO.x, LIGHT_SEEN_DOWN_TO.y, wayDown);
float thinEnough = 1.0 - smoothstep(LIGHT_COMES_THROUGH.x, LIGHT_COMES_THROUGH.y, pathToFarSide);
float seesThrough = smoothstep(0.7, 1.5, pathToSea / max(pathToFarSide, 1e-3)) * runsLevel * thinEnough;
float pathInLift = min(liftedWater / max(wayDown, LEAST_WAY_DOWN), pathToFarSide);
float pathSeen = pathInLift + (1.0 - seesThrough) * seaUnderLift / max(wayDown, LEAST_WAY_DOWN);
float seenDepth = pathSeen * wayDownIfFlat;
// (coloured by the depth round about: above)
seenDepth *= colouredAsDeep;
float lightThrough = seesThrough;
