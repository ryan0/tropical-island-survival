// Dry coral sand: its colour, the crumbs of coral and shell among its grains, and the relief of loose sand. It is never
// flat: it is scuffed and dented, more in one stretch and less in the next, it rolls gently from step to step, every
// grain and clod of it stands up, and where nobody has walked the wind leaves its ripples. All of that is slopes
// (ground-tiles/sand-tile.ts), and how they rise towards the sun is how much less of the sun's light they take, so that
// there is none of it in a shadow; and a little less of the sky's.
//
// Goes by point-shown.glsl and pictures-read.glsl. Sets sand (the colour that the parts after it lay things over),
// sunOnSlopes, broadPatches, zoneWander and isByWatersEdge.

const vec3 WARM_SAND = vec3(0.722, 0.715, 0.703);
const vec3 GREY_SAND = vec3(0.706, 0.71, 0.712);
// Loose sand's colour is multiplied by this. (It is then as white as the photographs' sunlit beaches, 226 of 255: any
// whiter, its lit slopes would be cut off at white, and it would lie flat at noon.)
const float LOOSE_SAND_PALENESS = 0.94;

// The crumbs of coral and shell among the grains: what each kind's colour is to the sand's, how light the grit is (from
// its average) where they turn from pale to dark, and from dark to pink; and how much of the sand they cover by their
// picture's own reading.
const vec3 PALE_CRUMB = vec3(1.13, 1.12, 1.1);
const vec3 DARK_CRUMB = vec3(0.8, 0.76, 0.7);
const vec3 PINK_CRUMB = vec3(0.98, 0.78, 0.7);
const vec2 DARK_FROM = vec2(-0.05, 0.0);
const vec2 PINK_FROM = vec2(0.06, 0.1);
const float CRUMBS_COVER = 2.0;

// The relief, each part as a share of the picture's own slopes: its scuffs and dents where the sand is least trodden and
// where it is most; its grains, at the hand and where one is less than a dot of the screen (as strong everywhere, they
// flickered as the eye crept); the beach's rolls; and the ripples the wind leaves, which lie in patches.
const vec2 SCUFFS = vec2(0.45, 1.05);
const vec2 SAND_GRAINS = vec2(1.3, 0.35);
const float SAND_ROLLS = 0.4;
const float WIND_RIPPLES = 0.26;
const vec2 WIND_RIPPLES_PATCHY = vec2(0.4, 0.62);
// Inland there is this much of it: trodden sand among the trees lies flatter than a beach.
const float INLAND_RELIEF = 0.7;

// The lowest sun it is lit by, as the upward part of the unit vector towards it: lower, every grain would be black on
// one side.
const float LOWEST_SUN_ON_SAND = 0.26;
// Between these heights of the sun (as above) its relief is softened by so much, and no slope loses or gains more of the
// sun's light than this: the lit sand all round throws its light into every hollow. (With none of it, sand at the feet at
// sundown was moon dust.)
const vec2 LOW_SUN = vec2(0.28, 0.5);
const float LOW_SUN_SOFTENS = 0.2;
const float DARKEST_PIT = -0.72;
const float DARKEST_PIT_IN_LOW_SUN = -0.42;
const float BRIGHTEST_IN_LOW_SUN = 0.3;
// What the sky's light alone shows of it, sun or no sun: the sky is lighter on the sun's side, and a hollow sees less of
// it than the level sand does.
const float SKY_FROM_SUNS_SIDE = 0.16;
const float HOLLOW_SEES_LESS_SKY = 0.13;

float broadPatches = groundFbm(xz * 0.11);
#ifndef ON_DRY_LAND
bool isByWatersEdge = height > WETTED_FROM - lagHi() && height < WETTED_TO;
#endif
// The beach is in zones by height above the sea, each boundary wandering so that none is a contour line.
// (The zones lie between the wetted band's foot and the top of the loose sand: nowhere else is the wander used.)
float zoneWander = height > WETTED_FROM - lagHi() && height < LOOSE_SAND_TO ? groundNoise(xz * 0.23 + 7.0) - 0.5 : 0.0;
// Coral sand is near white, a touch warm; paler and greyer in broad patches.
float broadShade = 0.94 + 0.12 * broadPatches;
float fineShade = 0.97 + 0.06 * groundNoise(xz * 1.9);
vec3 sand = mix(WARM_SAND, GREY_SAND, smoothstep(0.35, 0.7, broadPatches)) * broadShade * fineShade;

// (How much of a dot is crumb goes straight by the reading, and which kind it is by the grit round it: cut out sharply,
// and its kind told from the same reading, each was a spark as the eye crept.)
float crumbKind = texelColor.g - uGritAverage;
vec3 crumbColour = mix(PALE_CRUMB, mix(DARK_CRUMB, PINK_CRUMB, smoothstep(PINK_FROM.x, PINK_FROM.y, crumbKind)),
  smoothstep(DARK_FROM.x, DARK_FROM.y, crumbKind));
sand *= mix(vec3(1.0), crumbColour, min(CRUMBS_COVER * sandFinely.a, 1.0));

float loose = smoothstep(0.30, 0.62, height + zoneWander * 0.2)
  * mix(1.0, INLAND_RELIEF, smoothstep(1.75, LOOSE_SAND_TO, height));
sand *= mix(1.0, LOOSE_SAND_PALENESS, loose);
#ifndef INTO_SEA_PICTURE
if (loose > 0.0) {
  float trodden = smoothstep(0.35, 0.6, groundNoise(xz * 0.17 + 50.0));
  float scuffed = mix(SCUFFS.x, SCUFFS.y, trodden);
  float grainy = mix(SAND_GRAINS.x, SAND_GRAINS.y, smoothstep(SAND_GRAINS_BETWEEN.x, SAND_GRAINS_BETWEEN.y, groundInADot));
  // (how the sand rises to the world's east and south, from each picture as it is laid)
  vec2 slope = laidTurnedBack(scuffed * looseSandHere.rg + grainy * bedFinely.rg - 0.5 * (scuffed + grainy))
    + SAND_ROLLS * (looseSandRolls.rg - 0.5);
  slope = 2.0 * (SAND_STEEPEST * slope + WIND_RIPPLES * (1.0 - trodden)
    * smoothstep(WIND_RIPPLES_PATCHY.x, WIND_RIPPLES_PATCHY.y, broadPatches)
    * ((ripplesReadWest.x - 0.5) * vec2(-WIND_RIPPLES_MARCH.y, WIND_RIPPLES_MARCH.x)
      + (ripplesReadWest.y - 0.5) * WIND_RIPPLES_MARCH));
  // (the lamp in the sky: the moon's, once the sun is down)
  vec3 lamp = uSunDirection.y > 0.0 ? uSunDirection : uMoonDirection;
  // (The page's colours are as a screen shows them, where half the light is seven tenths of the number: hence the root.)
  sunOnSlopes = sqrt(max(1.0 - dot(slope, lamp.xz) / max(lamp.y, LOWEST_SUN_ON_SAND), 0.0)) - 1.0;
  float lowSun = 1.0 - smoothstep(LOW_SUN.x, LOW_SUN.y, lamp.y);
  sunOnSlopes = loose * clamp(sunOnSlopes * (1.0 - LOW_SUN_SOFTENS * lowSun),
    mix(DARKEST_PIT, DARKEST_PIT_IN_LOW_SUN, lowSun),
    mix(1.0, BRIGHTEST_IN_LOW_SUN, lowSun));
  float hollow = 2.0 * scuffed * (looseSandHere.b - 0.5) + (looseSandRolls.b - 0.5);
  sand *= 1.0 + loose * (HOLLOW_SEES_LESS_SKY * min(hollow, 0.3) - SKY_FROM_SUNS_SIDE * dot(slope, towardsSun));
}
#endif
