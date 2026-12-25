// The mirror, the water and what shows through it laid together, in the light that the clouds let by.
//
// Goes by the three parts before it, by what the surface mirrors, and by lagoon.glsl, lip.glsl and swell-lines.glsl. Sets
// colour, which the parts after it lay things on; waterHides, how much the water itself hides; and seenBehind.

// How much of a thing under more than a little water goes to grey (water-veil.glsl's seenDownThroughWater): on
// the ocean's side, and in the lagoon's glassy water.
const vec2 GREYS_UNDER_WATER = vec2(0.5, 0.28);
// The hollow under it is in its shade: so much darker.
const float UNDER_LIP_DARK = 0.28;

// The water under a cloud is duller, and the sun does not glitter there (nor anywhere, while a cloud stands between
// the eye and a low sun).
float cloudLight = texture2D(uCloudShadeMap, xz / CLOUD_SHADE_SPAN_M + 0.5).r;
waterColour *= mix(0.62, 1.0, cloudLight);
glints *= cloudLight * cloudLight * mix(uSunThroughCloud, 1.0, smoothstep(0.04, 0.16, uSunDirection.y));
// (a swell line's face is darker, its back lighter, from whatever angle it is seen: the tilt alone only shows at a
// low angle)
// What the surface mirrors, and what that hides: the mirror lies over the water, and both over the floor, by
// as much of the light as the law has the surface mirror, ripple by ripple. So near the eye a few streaks of
// sky lie on clear water, a faint sheen of sky lies on all of it, and far off the sky has four tenths of it
// and the water and its floor the rest. And a film of water on the sand mirrors nothing: there the sky only
// tints the water.
float mirrorHides = smoothstep(0.05, 0.5, waterDepth);
vec3 inMirror = mix(skyMirrored, waterColour, mirrorsTheSea);
glints *= 1.0 - mirrorsTheSea;
vec3 tinted = mix(waterColour, inMirror, fresnel * (1.0 - mirrorHides));
// (What shows through the water is the thing the picture holds, greyed and behind the water's glow by its own depth
// (water-veil.glsl), and not whatever the frame has drawn straight behind this spot.)
vec3 waterLight = uDaylight * waterInThisLight(uDaylight, NIGHT) * mix(0.62, 1.0, cloudLight);
vec3 seenBehind = seenDownThroughWater(behind.rgb, depthBehind,
  mix(GREYS_UNDER_WATER.x, GREYS_UNDER_WATER.y, inLagoon), waterLight);
vec3 colour = mix(seenBehind, tinted, opacity);
colour = lightAsOnScreen(mix(lightOf(colour), lightOf(inMirror), fresnel * mirrorHides)) + glints;
colour *= (1.0 - 0.13 * swellLineSide) * (1.0 - UNDER_LIP_DARK * underLip);
// (All of it is drawn now but for a film of water on the sand, which the end of the colouring clears. What is laid on it from
// here on is laid by how much the water itself hides, or in clear shallows the thinnest of it stands out.)
float waterHides = 1.0 - (1.0 - opacity) * (1.0 - fresnel * mirrorHides);
opacity = 1.0;
