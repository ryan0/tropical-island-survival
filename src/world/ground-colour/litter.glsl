// The trees' litter: a thin drift along the back of the beach; inland a little everywhere, and thick under the crowns it
// falls from. It gathers in drifts a step or two across, with barer ground between.
//
// Included by dry-land.glsl, after the stones.

// How thickly it lies, from 0 to 1: along the back of the beach; everywhere inland; more under a crown. (Under a crown
// the three come to less than all there is, so that the land's patchiness leaves gaps where the ground shows.)
const vec3 LITTER = vec3(0.1, 0.22, 0.6);
// (and more of it where it has made soil)
const float LITTER_ON_SOIL = 0.2;
// (and how far its drifts take it up and down)
const float LITTER_DRIFTS = 0.7;
// On a path there are the few leaves that have fallen since it was last walked. And below the height where the picture is
// the sea's wrack, which is all it can be there: a few sticks, and no heaps of weed.
const float LITTER_ON_PATH = 0.45;
const float LITTER_AMONG_WRACK = 0.35;
// On open sand it is gathered: less than the first of these is none, and from the second it lies as thickly as inland.
// (Few things to a stride and evenly over the whole beach, they were cut-outs scattered on white.)
const vec2 LITTER_GATHERS = vec2(0.22, 0.5);

// The picture's colours are multiplied by the first of these, a greyer straw (docs/LOOK.md, "Colour, measured"), and by
// the second where it has bleached to straw and silver in the open. What has lain there longest has gone this far on its
// way to the sand's colour.
const vec3 LITTER_TINT = vec3(0.99, 0.975, 0.94);
const vec3 BLEACHED_LITTER = vec3(1.14, 1.16, 1.18);
const float LITTER_PALES_IN_THE_OPEN = 0.3;

// A leaf that lies flat throws no shadow: one does where its edge has curled up off the sand, which is where the ground's
// fine noise is over the first of these, fully where it is over the second: about half of the litter's edges. (With a
// shadow along every edge, each leaf lay over a grey copy of itself, as a sticker does.)
const vec2 LITTER_CURLS = vec2(0.42, 0.6);

float drift = smoothstep(0.32, 0.68, 0.6 * groundNoise(xz * 0.7 + 5.0) + 0.4 * halfStepNoise);
float litter = backOfBeach * LITTER.x + inland * LITTER.y + underCrown * LITTER.z + patchy * 0.5
  + LITTER_ON_SOIL * soilCover + LITTER_DRIFTS * (drift - 0.5);
litter = clamp(litter, 0.0, 1.0) * max(offPath, LITTER_ON_PATH) * backOfBeach * (isWrack ? LITTER_AMONG_WRACK : 1.0);
float inTheOpen = (1.0 - inland) * (1.0 - smoothstep(0.1, 0.5, underCrown));
litter *= mix(1.0, smoothstep(LITTER_GATHERS.x, LITTER_GATHERS.y, litter), inTheOpen);
vec2 litterFrom = thingsShowFrom(litter);
float litterCover = coverOfThings(litterTile, litterInADot, litterFrom, litter,
  coverInClumps(litter, LITTER_FULL_COVER, clump), thingsBlur);
float litterTowardsSun = inShadowOfThings(litterTileSunward, litterFrom, litter);
vec3 litterColour = litterTile.rgb * LITTER_TINT * mix(vec3(1.0), BLEACHED_LITTER, dryness * dryness)
  * mix(vec3(1.0), DEEP_SHADE_STAIN, deepShade);
litterColour = mix(litterColour, SAND_AMONG_LITTER, LITTER_PALES_IN_THE_OPEN * inTheOpen);
float curledUp = smoothstep(LITTER_CURLS.x, LITTER_CURLS.y, 0.65 * handsBreadthNoise + 0.35 * fingersBreadthNoise);
sunOnSlopes *= 1.0 - litterCover;
ground = mix(ground, litterColour, litterCover)
  * litAgainstSun((litterCover - litterTowardsSun) * curledUp, sunOnThings);
