// How much of the sky the surface mirrors, and what sky: its colours, its clouds, and the big wave that comes in.
//
// Goes by surface-tilt.glsl, wind-on-water.glsl, ripples.glsl, wave-face.glsl and white-water.glsl. Sets fresnel, the share
// that is mirrored; skyMirrored, what is; mirrorsTheSea, how far that is other water; mirrored, the way the ray goes on;
// and lowSun.

// How much of the sky the surface mirrors is the law's, as an eye with no filter before it sees it
// (docs/research/seeing-through-water-from-a-low-eye.md has the law's tables and where these numbers are from).
// Flat water mirrors a fiftieth of the light that meets it square on and all of it edge on; between, within a
// half of a hundredth of the law for light that is not polarised, MIRRORED_SQUARE_ON_FROM_ABOVE and the rest of
// (1 - c) * exp(-MIRROR_FALLS_OFF * c), c being the cosine of the angle from square on.
const float MIRRORED_SQUARE_ON_FROM_ABOVE = 0.0204;
const float MIRROR_FALLS_OFF = 5.22;
// A sea in a breeze is rough with ripples too fine to draw, and far off with all its ripples: its far sides are
// turned from the eye and hidden behind its near ones, and it never mirrors as flat water looked along would.
// Measured by how steep its ripples are, squared and averaged: 0.003 in a calm, and as much more as the second
// number in a wind of 1 (which is taken for 6 m a second: Cox and Munk's measure of the open sea, 0.005 for
// every metre a second). Such a sea mirrors as flat water would that was looked at more squarely, by the third
// number's share of that measure (it fits the law's table for a rippled sea within three hundredths). So in the
// usual breeze the sea mirrors four tenths of the sky at most, where flat water would mirror nine.
// (Before the law was held to, the mirror was Schlick's rule eased by the wind, with two things laid on it: over
// bright shallows it was kept off the water until the eye looked far along it, and a gust's patch was given
// half as much again. Measured, it mirrored nothing of the sky nearer than fifteen degrees below the horizon,
// where the law has a fifth, and six tenths from seven degrees down, where the law has four: clear water
// ended at a band where the mirror began.)
const vec2 RIPPLES_SLOPES_SQUARED = vec2(0.003, 0.031);
const float ROUGH_LOOKS_SQUARER = 0.83;
// How far the ripples too fine to draw smear the clouds in the mirror, as a share of how rough they make it (radians).
const float CLOUDS_RUN_TOGETHER = 0.18;
// A gust's patch is rougher than the water round it and a slick smoother: by this much of the measure at the
// least, and so much more for the pattern of the gusts (1 for the two together is the wind's own).
const vec2 ROUGH_IN_GUSTS = vec2(0.3, 1.0);
// (and only as rough as what is not drawn, but by this share of it at the least)
const float NEVER_DRAWN = 0.2;
// A ripple's far side is seen no more nearly edge on than this share of how squarely the level sea is: less, and more of the
// sky lies in the water.
const float FAR_SIDES_EDGE_ON = 0.45;
// Nor a slope than this share of how squarely the eye meets level water there.
const float SLOPES_EDGE_ON = 0.5;
// Over deep water those limits go by degrees with how far a ripple is turned from the eye: lower by so much where it is
// turned away by this (the cosine of its angle).
const float FAR_SIDES_GRADED = 0.6;
const float FAR_SIDES_GRADED_OVER = 0.2;
// And its near side passes into its far side over so much, or over the second of these under a low sun, whose sky is so much
// brighter than the water that any edge shows.
const float NEAR_TO_FAR_SIDE = 0.08;
const float NEAR_TO_FAR_SIDE_LOW_SUN = 0.25;
// The sun is low below the first of these heights (the sine of its angle), and no longer low from the second.
const vec2 LOW_SUN = vec2(0.10, 0.45);
// The water is deep, in this, from the first of these depths (metres) to the second.
const vec2 MIRROR_GRADED_FROM_DEPTH = vec2(2.0, 5.0);
// Over clear shallows the limits go by the same turn, taken against how squarely level water is met, and further where a
// ripple is hardly turned away: so much lower where it is turned away as far as that goes, and so much higher where it is
// still turned to the eye. (There the edge between the sides stays sharp: "By degrees", below.)
const vec2 SHALLOWS_GRADED = vec2(0.6, 1.2);
const float SHALLOWS_GRADED_OVER = 0.45;
// What the eye sees of a far side mirrors the foot of the sky: up to this share of the eye's own height over it. (A true
// mirror turned further away would look down into the sea; turned back up to the sky, it had the blue of a third of the way
// up, and lay in evening water as grey-blue flakes with orange rims.)
const float FAR_SIDES_MIRROR_LOW = 0.15;
// And what shallow water mirrors is the sky's pale foot, by this share of how much higher up deep water looks: a deep blue
// laid over a turquoise floor was paint on it.
const float SHALLOWS_MIRROR_LOWER = 0.15;
// How much higher up the sky the smoothest water mirrors it from than a true mirror would (as a share of the way
// to straight up, before the square root that spreads the sky's colours): in a calm, and how much more from a
// light air on.
const vec2 MIRRORS_FROM_HIGHER = vec2(0.1, 0.3);
// Under a low sun it is so much less: the sea is the colour of the sky a little way up, darkened, warm towards the sun and
// cooler away from it. (Mirroring the blue from high up, the far sea was a violet band under an orange sky.)
const float LOW_SUN_MIRRORS_LOWER = 0.8;

// The mirror goes by every ripple: its near side, turned to the eye, is a window into the water, and its far
// side, turned away, a streak of sky. So clear water does not end at a line where the mirror begins: the streaks
// of sky start a few metres out, few and far between, and crowd together with distance, as in the photos. (Far
// off, where a ripple is smaller than a dot of the picture, the texture's own blurring runs them together.)
float flatTurnedToEye = dot(shownNormal, towardsCamera);
float lookedAlong = 1.0 - clamp(isUnderside ? -flatTurnedToEye : flatTurnedToEye, 0.0, 1.0);
// How much sky the surface mirrors. A real sea is too rough to be a perfect mirror even at the horizon.
// (A ripple's far side takes up less of the eye's view than its near side does, the less the nearer it is to
// edge on: so it counts as no more edge on than FAR_SIDES_EDGE_ON has it. Without this, water looked along from the
// beach was all far sides, and all mirror.)
float flatFacesEye = 1.0 - lookedAlong;
float rippleFacesEye = clamp(dot(normal, towardsCamera), 0.0, 1.0);
// (And the front of a small swell, looked down on from behind it: most of it is hidden by its own crest. Mirroring as
// the sliver that was drawn of it did, edge on, it was a thin violet line along every swell over the shallows.)
float edgeOnAtMost = max(flatFacesEye * FAR_SIDES_EDGE_ON, towardsCamera.y * SLOPES_EDGE_ON);
// (By degrees, over deep water: the further a ripple is turned from the eye the more of the sky it mirrors, and its near
// side passes into its far side without an edge. All far sides alike, a breeze was flat blue plates with cut edges. Over
// clear shallows, where the floor shows between the ripples, the grades between the two sides were a milky veil, and there
// are none: only the far sides differ, each by its own turn. All alike, they were scraps of blue paper on the reef.)
float byDegrees = smoothstep(MIRROR_GRADED_FROM_DEPTH.x, MIRROR_GRADED_FROM_DEPTH.y, waterDepth);
float turnedToEye = dot(normal, towardsCamera);
float turnedInShallows = clamp(turnedToEye / (SHALLOWS_GRADED_OVER * max(flatFacesEye, 0.1)), -1.0, 1.0);
edgeOnAtMost *= 1.0 + mix(turnedInShallows * (turnedInShallows < 0.0 ? SHALLOWS_GRADED.x : SHALLOWS_GRADED.y),
  FAR_SIDES_GRADED * clamp(turnedToEye / FAR_SIDES_GRADED_OVER, -1.0, 0.25), byDegrees);
float lowSun = 1.0 - smoothstep(LOW_SUN.x, LOW_SUN.y, uSunDirection.y);
float passesOver = max(mix(NEAR_TO_FAR_SIDE, NEAR_TO_FAR_SIDE_LOW_SUN, lowSun) * byDegrees, 1e-3);
float isNearSide = clamp(0.5 + 0.5 * (rippleFacesEye - edgeOnAtMost) / passesOver, 0.0, 1.0);
float facesEye = mix(edgeOnAtMost, rippleFacesEye, isNearSide) + passesOver * isNearSide * (1.0 - isNearSide);
// (RIPPLES_SLOPES_SQUARED, above: rougher in a gust's patch, smoother in a slick; in broad patches the size
// of the gusts themselves, the 37 m reading and the slow one together, so that neither's repeat shows)
float ruffled = (1.0 - slick) * (0.2 + 1.5 * blotchesLarge * (0.5 + windPatches));
// (and only as rough as what is not drawn: the rest is in the normal)
float slopesSquared = (RIPPLES_SLOPES_SQUARED.x
  + RIPPLES_SLOPES_SQUARED.y * uWind * min(ROUGH_IN_GUSTS.x + ROUGH_IN_GUSTS.y * ruffled, 2.0))
  * mix(NEVER_DRAWN, 1.0, ripplesUndrawn);
float metSquarely = min(sqrt(facesEye * facesEye + ROUGH_LOOKS_SQUARER * slopesSquared), 1.0);
float fresnel = MIRRORED_SQUARE_ON_FROM_ABOVE
  + (1.0 - MIRRORED_SQUARE_ON_FROM_ABOVE) * (1.0 - metSquarely) * exp(-MIRROR_FALLS_OFF * metSquarely);
// (A ray mirrored a little way down into the water, off a ripple, is turned back up to the sky. One mirrored well
// down - under a lip, or off a face seen from above - meets the sea: there the surface mirrors water like itself.)
vec3 mirrored = reflect(-towardsCamera, normal);
// (Not off a ripple on level water, however low its far side sends the eye's line: that meets the next ripple, and most of
// it goes up to the sky from there. Taken for the sea's own colour, such dots were dark specks over the pale reef flat.)
float mirrorsTheSea = smoothstep(0.15, 0.5, -mirrored.y) * smoothstep(0.04, 0.20, steep);
// (Nor does the underside of a lip have any sky before it.)
mirrorsTheSea = max(mirrorsTheSea, smoothstep(0.0, 0.2, -waveNormal.y));
float farSidesMirror = mix(1.0, towardsCamera.y * FAR_SIDES_MIRROR_LOW, byDegrees);
mirrored.y = min(abs(mirrored.y), mix(farSidesMirror, 1.0, isNearSide)) + 0.02;
mirrored = normalize(mirrored);
// (The clouds are looked for by the broad ripples alone. Each small ripple mirrors its own bit of sky, and where
// that bit was now a white cloud and now the blue beside it, a breeze was a speckle of white dashes: the eye
// sees the small ripples' clouds run together.)
vec2 broadSlope = ripplesOnSlope - smallRipplesSlope * seasRipplesLeft;
vec3 cloudsMirrored = reflect(-towardsCamera, normalize(waveNormal + vec3(-broadSlope.x, 0.0, -broadSlope.y)));
cloudsMirrored.y = abs(cloudsMirrored.y) + 0.02;
cloudsMirrored = normalize(cloudsMirrored);
// (Ruffled water mirrors the sky from higher up, where it is bluer: gust patches read darker than the slicks.
// And no water is so smooth that it mirrors the very foot of the sky, which is nearly white: without the first
// number the sea far off is a pale sheet, where a real one is a deeper blue than the sky above it.)
// (And in any wind each ripple carries finer ones, too small to draw, which turn its mirror up the sky: so a
// streak of sky on clear water is the deep blue of the sky a third of the way up, darker than the sunlit
// shallows it lies on. Mirroring the sky's pale foot, the streaks were there but could not be seen.)
float ruffledLooksHigher = MIRRORS_FROM_HIGHER.x + MIRRORS_FROM_HIGHER.y * lightAir
  + (1.0 - slick) * (0.12 + 0.14 * max(windOverUsual - 1.0, 0.0));
ruffledLooksHigher *= mix(NEVER_DRAWN, 1.0, ripplesUndrawn) * (1.0 - LOW_SUN_MIRRORS_LOWER * lowSun);
ruffledLooksHigher *= mix(SHALLOWS_MIRROR_LOWER, 1.0, byDegrees);
// (The sky's own colours, as the sky dome draws them (sky/sky-gradient.glsl): at golden hour and in the evening
// the sea takes the sky's warmth, its fire towards the sun and its mauve away from it. And the sun's broad glow
// in the sky round it, which lies on the water under a low sun as a wide pale path.)
vec3 skyMirrored = skyGradient(normalize(mirrored.xz + 1e-5), clamp(mirrored.y + ruffledLooksHigher, 0.0, 1.0));
skyMirrored += uSunColour * sunsBroadGlow(sqrt(max(0.0, 2.0 - 2.0 * dot(mirrored, uSunDirection)))) * sunShows;
// (The clouds run together where the ripples, or a dot of the picture, sweep the mirror across them: they are read
// from a copy as soft as that is broad. From the sharp picture every ripple drew the clouds' outlines small, as
// hairlines on a wave's face and swirls like wood's grain on glassy water.)
float mirrorSweeps = max(length(dFdx(cloudsMirrored)), length(dFdy(cloudsMirrored)))
  + CLOUDS_RUN_TOGETHER * sqrt(slopesSquared);
float cloudCopy = log2(max(mirrorSweeps * float(textureSize(uSkyPictureFrom, 0).x) / FULL_TURN, 1.0));
skyMirrored = skyInWater(skyMirrored, NIGHT);
if (fresnel > 0.05 && !isAllWhite) {
  // The clouds, mirrored: the same sky pictures the sky shows, looked up in the mirrored direction. The sky
  // slides each picture by how far the clouds have drifted since it was drawn (sky.frag.glsl); here that is
  // left out. The mirrored clouds lag by a degree or two at most, less than the waves smear them, and the
  // slide would cost every water pixel two more texture reads.
  vec2 cloudUv = onSkyPicture(cloudsMirrored);
  vec4 fromPictureA = texture2DLodEXT(uSkyPictureFrom, cloudUv, cloudCopy);
  vec4 fromPictureB = texture2DLodEXT(uSkyPictureTo, cloudUv, cloudCopy);
  vec4 clouds = mix(fromPictureA, fromPictureB, uSkyPictureBlend);
  float skyShows = 1.0 - clouds.a + clouds.b;
  // (red was divided by 2.3 to fit in the picture)
  vec3 sunlitCloud = uCloudInSun * clouds.r * mix(2.4, 1.85, uDaylight);
  vec3 shadedCloud = uCloudInShade * clouds.g * 0.82;
  skyMirrored = skyMirrored * skyShows + sunlitCloud + shadedCloud;
}

#ifdef WATER_STANDS_STEEP
if (vWaveAhead.x > 0.0 && vWaveAhead.x < MIRRORS_WAVE_WITHIN.y && vWaveAhead.w > 0.0 && isFace < 1.0) {
  // (by the broad ripples alone, as the clouds are: each small one that met the wave's dark face was a dark speck)
  vec4 waveMirrored = waveInTheMirror(cloudsMirrored, xz / max(distanceFromCentre, 1e-3));
  skyMirrored = mix(skyMirrored, waveMirrored.rgb, waveMirrored.a * awayFromSeam * (1.0 - isFace));
}
#endif
