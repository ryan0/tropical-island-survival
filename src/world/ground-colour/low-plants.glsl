// The low plants that creep over the land. Runners reach out over the sand from where the plants begin; inland they make
// mats where the ground is lush and round the feet of shrubs, and leave the dry stretches and the deep shade bare.
//
// Included by dry-land.glsl, after the litter.

// How much of them there is inland, as a sum: on middling ground; more where it is lush; a little more at a shrub's foot;
// and fewer by this under its low roof. (Much more at a shrub's foot, the ground between a hedge's bushes was all foot: a
// bright green lawn, where a hedge stands on sand and its own dead leaves.)
const vec3 LOW_PLANTS = vec3(-0.05, 1.1, 0.18);
const float LOW_PLANTS_UNDER_A_SHRUB = -0.5;
// They grow as mats with bare sand between: there are none where that sum is under the first number and a whole mat where
// it is over the second. (Shown by the sum itself, most of the land had a few leaves of each plant and no plant.)
const vec2 LOW_PLANTS_IN_MATS = vec2(0.52, 0.74);
// The thickest a mat grows, as a share of the tile's plants: the sand shows through even that, or it is a carpet.
const float THICKEST_MAT = 0.8;

float tongues = smoothstep(0.3, 0.62, groundNoise(xz * 0.31 + 31.0));
float runnersOut = smoothstep(1.25, 1.75, plantsEdge) * (1.0 - inland) * (0.1 + 0.8 * lushness) * tongues;
float mats = LOW_PLANTS.x + LOW_PLANTS.y * lushness + LOW_PLANTS.z * atShrubsFoot - 0.35 * dryness
  - 0.4 * deepShade + LOW_PLANTS_UNDER_A_SHRUB * treeCover.a + patchy * 0.9;
mats = smoothstep(LOW_PLANTS_IN_MATS.x, LOW_PLANTS_IN_MATS.y, mats);
float lowPlants = clamp(max(runnersOut, inland * mats * THICKEST_MAT), 0.0, 1.0) * offPath;
vec2 lowPlantsFrom = thingsShowFrom(lowPlants);
float plantCover = coverOfThings(lowPlantsTile, lowPlantsInADot, lowPlantsFrom, lowPlants,
  coverInClumps(lowPlants, LOW_PLANTS_FULL_COVER, clump), thingsBlur);
ground = mix(ground, lowPlantsTile.rgb, plantCover);
sunOnSlopes *= 1.0 - plantCover;
