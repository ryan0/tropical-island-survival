// The wind on the water: how steep it makes the ripples, in gusts, in lulls and in shelter, and what that comes to with a
// wader's wake as the slope of the surface.
//
// Goes by lagoon.glsl and ripples.glsl. Sets surfaceSlope, and of it largeRipples and smallRipplesSlope; slick (0 ruffled
// to 1 glassy), ruffling, windOverUsual, lightAir, freshWind and wake; and ripplesUndrawn, how much of the ripples a dot
// (dotAcross metres of sea) is too wide to draw.

// The shortest ripple in the picture, at its smallest reading, is so long (m), and there are so many doublings from it to
// the longest.
const float RIPPLES_FINEST = 0.055;
const float RIPPLES_OCTAVES = 7.0;
// How steep each of the three is. (The broadest are the waves of half a metre to a few metres that carry the ripples. At half
// this, a swell had fine ripples on it and nothing between: a texture laid on a smooth hill.)
const vec3 RIPPLES_STEEP = vec3(0.95, 1.05, 2.1);
// How steep the longest waves of the wind are. Where the mesh itself has waves of that length, the chop, the reading keeps
// this share.
const float LONG_RIPPLES_STEEP = 0.34;
const float LONG_RIPPLES_UNDER_CHOP = 0.3;
// Far off they are drawn so many times steeper again, from the first of these distances and in full from the second.
const float LONG_RIPPLES_SHOW = 4.0;
const vec2 LONG_RIPPLES_SHOW_FROM = vec2(50.0, 220.0);
// The small ripples ride the larger waves: a wave presses them together on its crest, where they stand steeper, and draws
// them out in its trough, where they lie nearly smooth. By so much for the middling, the large and the chop (for each of
// their own typical heights), and never less nor more than these shares of what they are on level water.
const vec3 RIPPLES_RIDE = vec3(0.30, 0.22, 0.30);
const vec2 RIPPLES_RIDE_WITHIN = vec2(0.35, 1.8);
// Ripples come in groups, a few strides across: where a soft blotch is between the first two of these the middling ones go
// from this share of their usual height to that, and the small ones the other way, so that no patch is bare. (All as high
// as each other, the middling ripples lay over the sea like combed hair.)
const vec2 GROUPS_FROM = vec2(0.32, 0.68);
const vec2 MIDDLING_IN_GROUPS = vec2(0.25, 1.75);
const vec2 SMALL_BETWEEN_GROUPS = vec2(1.45, 0.60);
// Between gusts the wind lets the water go smooth: where its pattern is above these, and by so much of the small ripples.
const vec2 LULLS_FROM = vec2(0.44, 0.56);
const float SMOOTH_IN_LULLS = 0.85;
// How much of the middling ripples (the second reading) wholly sheltered water keeps.
const float MIDDLING_RIPPLES_IN_SHELTER = 0.8;
// The lagoon, wherever its water is deep, has this share of the open sea's.
const float RIPPLES_IN_LAGOON = 0.7;
// The ripples' steepness, up to the usual breeze, goes as the wind's strength to this power.
const float RUFFLES_BY_WIND = 0.5;
// In a fresh wind it is the waves that grow, and those are the mesh's (chop.ts): the ripples on them grow by no more than
// this for each time the usual breeze. (By 3.6, a gale was the same flat sea with a coarse grain on it.)
const float RUFFLES_BY_FRESH_WIND = 0.12;
// The largest of them, two strides long and more, are chop too: they grow by so much for each time the usual breeze.
const float LARGE_RIPPLES_BY_FRESH_WIND = 0.6;
// How much steeper the small ripples are between the two arms of a wader's wake (wake-shape.glsl).
const float WAKE_CRINKLES = 0.9;

// How much of the ripples is too fine to be drawn here, 0 to 1: they are as steep at every length, from RIPPLES_FINEST
// metres up, so it goes by how many times that a dot of the screen is across.
float dotAcross = dotOfSeaAcross(pixelStepX, pixelStepY);
float ripplesUndrawn = clamp(log2(max(2.0 * dotAcross / RIPPLES_FINEST, 1.0)) / RIPPLES_OCTAVES, 0.0, 1.0);

// Sheltered water (shallows, close to the beach, the lagoon) carries only small ripples.
float deepEnough = 0.35 + 0.65 * smoothstep(0.0, 2.0, waterDepth);
float offTheBeach = mix(0.55, 1.0, clamp(reefDistance / DROP_OFF_BEGINS, 0.0, 1.0));
float rippleExposure = deepEnough * mix(offTheBeach, RIPPLES_IN_LAGOON, inLagoon);
// (and the longest are raised only out where the wind has had the whole sea to raise them on)
float openToWind = smoothstep(FORE_REEF_BEGINS, FORE_REEF_BEGINS + 40.0, reefDistance) * (1.0 - inLagoon);
// The wind does not ruffle the water evenly: gusts roughen and darken it in patches, and between them lie slicks,
// glassy and paler, that mirror the sky - most of all on sheltered water. The slow reading, mixed with the 37 m
// one.
float slick = smoothstep(LULLS_FROM.x, LULLS_FROM.y, windPatches * 0.65 + blotchesLarge * 0.35) * (0.62 + 0.15 * inLagoon);
// (a light air leaves wide slicks, a calm is one great slick, a fresh breeze leaves few)
float windOverUsual = uWind / USUAL_WIND;
float lightAir = smoothstep(0.0, 0.5, windOverUsual);
slick = clamp(slick * max(1.9 - 0.9 * windOverUsual, 0.0) + 1.0 - lightAir, 0.0, 1.0);
// (gusts come and go in patches)
float gust = (0.6 + 0.8 * blotchesLarge) * (1.0 - SMOOTH_IN_LULLS * slick);

// (Sheltered water has none of the long ripples, but most of the middling ones, a stride or two long: it is
// those that show a few metres out and beyond, each drawn out level by the view into a streak of sky or a
// window to the floor. The small ones are too fine to be made out there, and without the middling ones
// sheltered water was a smooth sheet from ten metres out.)
// (Far off each long wave carries all the shorter ones, too fine to draw there, steeper on its front than on its back: the
// eye takes them together for the long one's own steepness, and sees dark dashes almost to the horizon.)
float longRipplesSteep = LONG_RIPPLES_STEEP * mix(1.0, LONG_RIPPLES_UNDER_CHOP, ofChop)
  * (1.0 + LONG_RIPPLES_SHOW * smoothstep(LONG_RIPPLES_SHOW_FROM.x, LONG_RIPPLES_SHOW_FROM.y, cameraDistance));
float freshWind = max(windOverUsual - 1.0, 0.0);
vec2 largeRipples = (largeSlope * RIPPLES_STEEP.x * (1.0 + LARGE_RIPPLES_BY_FRESH_WIND * freshWind) + longSlope * longRipplesSteep * openToWind) * rippleExposure;
float inGroup = smoothstep(GROUPS_FROM.x, GROUPS_FROM.y, blotchesMedium);
vec2 mediumRipples = mediumSlope * RIPPLES_STEEP.y * mix(MIDDLING_IN_GROUPS.x, MIDDLING_IN_GROUPS.y, inGroup)
  * mix(MIDDLING_RIPPLES_IN_SHELTER, 1.0, rippleExposure);
float ridesOn = 1.0 + dot(RIPPLES_RIDE, vec3(vec2(ripplesMedium.z, ripplesLarge.z) / RIPPLES_TYPICAL_HEIGHT, chopStands));
vec2 smallRipples = smallSlope * RIPPLES_STEEP.z * mix(SMALL_BETWEEN_GROUPS.x, SMALL_BETWEEN_GROUPS.y, inGroup)
  * (0.70 + 0.30 * rippleExposure) * gust
  * clamp(ridesOn, RIPPLES_RIDE_WITHIN.x, RIPPLES_RIDE_WITHIN.y);
// The wind ruffles the surface (windOverUsual = 1 in the island's usual breeze): none of it in a calm - the water
// is glass - and more than usual when it blows fresh. The swell below is not the wind's and stays.
// (A light air ruffles it nearly as steeply as a breeze does, only in smaller ripples: the steepness of a real
// sea's ripples grows as the square root of the wind. Growing with the wind itself, a light air left the lagoon
// a smooth sheet a few metres out, where the photos show it ruffled all over.)
float ruffling = windOverUsual < 1.0
  ? pow(max(windOverUsual, 1e-4), RUFFLES_BY_WIND) : 1.0 + RUFFLES_BY_FRESH_WIND * (windOverUsual - 1.0);
// (But water is never quite still: with no wind at all the broad ripples are left, low and slow, and the sky
// lies in the water in long lazy shapes.)
// (And the small ripples are never steeper than SMALL_RIPPLES_STEEPEST times the usual: in a gale it is the
// waves that grow, not the ripples on them.)
// (With the wake of whoever is wading or swimming here: its crests mirror the sky and bend what is under them
// as the broad ripples do, and between its two arms the small ripples are so much the steeper: crinkled.)
#ifdef WATER_ON_A_PLAIN_DAY
const vec4 wake = vec4(0.0);
#else
vec4 wake = wakeAt(xz);
#endif
vec2 broadRipplesSlope = (largeRipples + mediumRipples) * max(ruffling, NEVER_QUITE_STILL) + wake.xy;
vec2 smallRipplesSlope = smallRipples * min(ruffling, SMALL_RIPPLES_STEEPEST) * (1.0 + WAKE_CRINKLES * wake.w);
vec2 surfaceSlope = broadRipplesSlope + smallRipplesSlope;
