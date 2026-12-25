// The ripples, read from their picture: how the water slopes by each size of them and how high each stands. (How strong they
// are is wind-on-water.glsl's.)
//
// Goes by lying-foam.glsl and functions/reading-ripples.glsl, which has the numbers. Sets ripplesLarge, ripplesMedium,
// ripplesSmall and ripplesLong (the slope on the reading's own way, and the height); largeSlope, mediumSlope, smallSlope
// and longSlope along x and z; the soft blotches of the two larger sizes and windPatches; what the readings were made by,
// for others to be made alike (ripplesFrom, ripplesFurtherOut, rippleTime, ripplesTurned); and laceStepX and laceStepY, by
// which the lace is read.

// Ripples: their picture read three times, 41 m, 13 m and 4 m across, each copy turned its own way, so the eye finds
// no repeat. Far away the GPU blends each copy smooth by itself. (The clock is wrapped, so that the readings stay
// exact however long the game has run: after RIPPLES_REPEAT seconds each is back where it began.)
// (They are read here, before the branch that follows: the underside is bent by them as the top is.)
// (They belong to the water and not to the wave, which passes under them and lifts them; and on a wave they are read
// a little further out for each metre the water stands higher. By their place on the sea alone they were smeared down
// an upright face. By where the water lay at rest, they were drawn out sixfold on a face about to break, until the
// texture's own dots showed. But a wave that breaks takes the water of its face and its lip along with it, and the
// ripples with the water: breaker-shapes-picture.ts. And over the reef each wave carries the water in and lets it back, and
// all that floats on it: the foam's picture says how far.)
#ifdef WATER_STANDS_STEEP
float ripplesFurtherOut = (vWaterPosition.y - uSeaLevel) * RIPPLES_CLIMB;
#ifdef WATER_IS_BREAKER
ripplesFurtherOut += vWaterCarried;
#endif
vec2 ripplesFrom = xz + xz / max(distanceFromCentre, 1e-3) * ripplesFurtherOut - carriedBy;
#elif defined(WATER_IS_LAGOON)
// (as in the wave mesh, or they broke off along the line where the two meet)
vec2 ripplesFrom = xz + xz / max(distanceFromCentre, 1e-3) * (vWaterPosition.y - uSeaLevel) * RIPPLES_CLIMB;
#else
vec2 ripplesFrom = xz;
#endif
float rippleTime = mod(uTime, RIPPLES_REPEAT);
vec2 onLarge = onRipples(ripplesFrom, LARGE_RIPPLES_WAY, RIPPLES_A_METRE.x, RIPPLES_A_SECOND.x, rippleTime);
vec2 onMedium = onRipples(ripplesFrom, MEDIUM_RIPPLES_WAY, RIPPLES_A_METRE.y, RIPPLES_A_SECOND.y, rippleTime);
vec2 onSmall = onRipples(ripplesFrom, SMALL_RIPPLES_WAY, RIPPLES_A_METRE.z, RIPPLES_A_SECOND.z, rippleTime);
// (soft blotches of the same two sizes, for the lumps of foam, the gusts and the slicks as well)
float blotchesLarge = texture2D(uDetail, onLarge).b;
float blotchesMedium = texture2D(uDetail, onMedium).b;
vec3 ripplesTurned = rippleTime * RIPPLES_TURN.xyz + RIPPLES_OUT_OF_STEP * blotchesLarge;
vec3 ripplesLarge = ripplesAt(texture2D(uRipples, onLarge, RIPPLES_SMOOTHER), ripplesTurned.x);
vec3 ripplesMedium = ripplesAt(texture2D(uRipples, onMedium, RIPPLES_SMOOTHER), ripplesTurned.y);
vec3 ripplesSmall = ripplesAt(texture2D(uRipples, onSmall, RIPPLES_SMOOTHER), ripplesTurned.z);
vec2 largeSlope = backFromAlongAndLeft(ripplesLarge.xy, LARGE_RIPPLES_WAY);
vec2 mediumSlope = backFromAlongAndLeft(ripplesMedium.xy, MEDIUM_RIPPLES_WAY);
vec2 smallSlope = backFromAlongAndLeft(ripplesSmall.xy, SMALL_RIPPLES_WAY);
// One slow reading, 250 m across and drifting, for the wind's gusts and slicks (wind-on-water.glsl).
// (In it, too, are the longest waves the wind has raised, five to fifty metres long: far off, where the shorter are finer
// than a dot, they are what shows.)
vec2 onLong = onRipples(xz, LONG_RIPPLES_WAY, LONG_RIPPLES_A_METRE, RIPPLES_A_SECOND.w, rippleTime);
float windPatches = texture2D(uDetail, onLong).b;
vec3 ripplesLong = ripplesAt(texture2D(uRipples, onLong),
  rippleTime * RIPPLES_TURN.w + RIPPLES_OUT_OF_STEP * windPatches);
vec2 longSlope = backFromAlongAndLeft(ripplesLong.xy, LONG_RIPPLES_WAY);
// (How the place the foam's readings are made at changes from one dot of the screen to the next: they are made inside
// branches, where the card cannot work it out for itself.)
vec2 laceStepX = dFdx(laceFrom);
vec2 laceStepY = dFdy(laceFrom);
