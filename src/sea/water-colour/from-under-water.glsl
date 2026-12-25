// The surface for an eye under water, whole: nothing after this is worked out for it. (functions/from-under-water.glsl has
// what is seen there.)
//
// Goes by lying-foam.glsl and ripples.glsl. Sets the dot's colour.

// The ripples' finest reading is so many times as fine as the finest of the top side.
const float FINER_FROM_BELOW = 3.3;
const float FINEST_FROM_BELOW_A_SECOND = 0.014;
// Far off, they go by the blotches so much and by the ripples' heights so much.
const vec2 FAR_GLINTS_BY = vec2(0.6, 0.5);

// (the water's depth here, as depth.glsl works it out for the top side: the floor's picture has no mipmaps
// and may be read anywhere)
float depthBelow = vWaterPosition.y + SEA_FLOOR_DEPTH;
if (IS_FLAT_SHEET < 0.5) depthBelow = vWaterPosition.y - groundHeightAt(xz);
vec4 foamFine = fineLaceAt(laceFrom, laceStepX, laceStepY);
// (The eye is seldom two metres under it, and the mirror doubles a ripple's slope: it needs them finer than the top
// does. With the foam's soft blotches for its finest it was a few smooth slabs, "oily", where every photograph has
// it streaked.)
// (It turns twice for the small ones' once: a whole number of rounds, where the clock is wrapped.)
vec2 onFinest = onRipples(ripplesFrom, MEDIUM_RIPPLES_WAY, RIPPLES_A_METRE.z * FINER_FROM_BELOW, FINEST_FROM_BELOW_A_SECOND,
  rippleTime);
vec3 ripplesFinest = ripplesAt(texture2D(uRipples, onFinest, RIPPLES_SMOOTHER), ripplesTurned.z * 2.0);
vec3 surfaceUp = rippledFromBelow(vWaterNormal, largeSlope, mediumSlope, smallSlope,
  backFromAlongAndLeft(ripplesFinest.xy, MEDIUM_RIPPLES_WAY));
// (Each ripple is a lens too: it gathers the light here and spreads it there. Broadly, by the ripples that
// are drawn; and finely, by facets a hand across, which glint. Far off the fine ones cannot be told apart,
// and the glints go by coarser ripples, so that the far surface still glitters.)
// (Three sizes of ripple together, so that the glints are of all sizes and lie in drifts, not in rows: by
// the finest alone they were polka dots.)
float nearFacets = foamFine.b * 0.44 + blotchesMedium * 0.56;
// (and by the ripples' own heights: by the blotches alone the far glints were pale ovals, lily pads on a ceiling)
float farFacets = 0.5 + (blotchesMedium - 0.5) * FAR_GLINTS_BY.x + (ripplesMedium.z + ripplesSmall.z) * FAR_GLINTS_BY.y;
float fineFacets = mix(nearFacets, farFacets, smoothstep(6.0, 22.0, cameraDistance));
vec2 gathered = vec2(blotchesMedium, fineFacets);
// (and the foam the waves have left here: its lumps, in the ripples' own readings, and its bubbles, which
// are the foam's lace seen from the other side)
vec2 foamLumps = vec2(blotchesMedium * 0.6 + blotchesLarge * 0.25 + foamFine.a * 0.15, foamFine.a);
vec3 underside = seenFromUnderWater(towardsCamera, cameraDistance, surfaceUp, xz, depthBelow, gathered,
  waveFoam, foamLumps);
gl_FragColor = vec4(underside + (hash(gl_FragCoord.xy) - 0.5) * (2.0 / 255.0), 1.0);
