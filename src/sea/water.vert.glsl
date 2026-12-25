// The water's vertex shader: it moves the wave mesh by the wave model and the lagoon (WATER_IS_LAGOON) by the wind's chop alone,
// and passes the far sea (IS_FLAT_SHEET 1) through untouched. The colouring is water.frag.glsl's, as for all water.
//
// Needs the wave model's defines (see waves.glsl), which water-materials.ts writes.
//
// Read docs/DEVICE_NOTES.md first: the wave mesh carries position and nothing else, no function here has out or
// inout parameters, and nothing branches once the position is put together. The block at the end is the hard limit
// that keeps a bad vertex from being flung away.

uniform float uTime;    // seconds on the clock the waves run by
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)

centroid varying vec3 vWaterPosition;      // this point's position in the world
centroid varying vec3 vWaterNormal;      // the surface's normal
centroid varying vec4 vWaveState;   // the wave model here: (foam being made 0..1, metres off the beach, how high the swells lift
                       // the water, and how high the wind's chop does, in its own typical heights)
centroid varying float vWaterBehind;   // metres of water behind the surface, level with it (see water.frag.glsl)
#ifdef WATER_LEAVES_STRIP_BY_DOT
centroid varying float vStrip;   // how far inside the strip that the breaker's own mesh draws, in metres (water.frag.glsl)
#endif
#ifdef WATER_STANDS_STEEP
centroid varying vec2 vWaterAtRest;    // where this water lies on the still sea (x, z): the foam it carries is read there
centroid varying vec4 vWaveAhead;    // the big wave coming in on this water: (metres from here to its crest; its height in
                       // metres; how far it has turned white, 0..1; how much this water has to do with it, 0..1)
// A broken wave of each swell: (how white it is here, 0..1; metres behind its crest; its height in metres; metres along the
// reef to where its crest is).
centroid varying vec4 vMainBore;
centroid varying vec4 vOtherBore;
#endif

#include "waves"
#ifdef WATER_STANDS_STEEP
#include "crest-place"
uniform float uBreakerShown;    // 1 while the breaker's own mesh is drawn
#endif

// The surface's slope, and how a crest lies, are measured between points this many metres apart: about as far as the
// mesh's own corners near the shore. (When a wave comes in is read from a picture that tells it, half a minute in, to a
// thirtieth of a second, which is 7 cm of a wave. Over 10 cm most of the slope was that: it leapt from ring to ring of
// the mesh, and the edge of a small wave's white water was long spikes at the islet's horns.)
const float SLOPE_STEP = 0.5;
#ifdef WATER_STANDS_STEEP
// The wave mesh leaves out the strip that the breaker's own mesh draws, in one of two ways. Far off, where its triangles are
// wide and cut the corners of a strip that bends, dot by dot (WATER_LEAVES_STRIP_BY_DOT; water.frag.glsl). Near the eye, a
// triangle at a time: there a shader that may leave out any dot costs the phone much, for its card, made to hide first and
// colour after, can hide nothing behind such a sheet until it has asked the shader. A corner so many metres inside the
// strip, on the reef and on the shore, takes every triangle it is a corner of with it: so this is more than one of those
// ever reaches across the strip, with a metre to spare...
const vec2 LEFT_OUT_FROM = vec2(4.5, 3.0);
// ...and more by so much for each metre further off the beach than this, where the rows draw apart (water-config.ts).
const float ROWS_DRAW_APART_FROM = 160.0;
const float ROWS_DRAW_APART = 0.15;
// And it does so only where the crest is held so well that it is held at the next corner too, or for a frame or two, as a
// wave was let go or taken up, a slit opened between the triangles left out and where the breaker's mesh begins.
const float HELD_TO_TAKE_TRIANGLES = 0.5;
// Such a corner is put this far beyond the furthest the eye sees: the card cuts off there what is drawn.
const float BEYOND_ALL_SIGHT = 1000.0;
const float FAR_OUTSIDE_STRIP = -1000.0;
// Where the breaker's mesh and this one lie on each other this one counts as this much lower (metres), and lower still
// for each metre it is from the eye, for the depth of things far off is known less finely; and no line of sight is
// taken as flatter than this.
const float OVERLAP_COUNTS_LOWER = 0.25;
const float OVERLAP_LOWER_WITH_DISTANCE = 0.0006;
const float OVERLAP_FLATTEST_SIGHT = 0.08;
const float OVERLAP_LOWER_OF_DEPTH = 0.5;
#endif

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWaterNormal = vec3(0.0, 1.0, 0.0);
  // (the far sea counts as open water, far off the beach)
  vWaveState = vec4(0.0, 200.0, 0.0, 0.0);
  // (the flat sea has no far side to be seen through)
  vWaterBehind = 100.0;
  #ifdef WATER_STANDS_STEEP
  vWaterAtRest = wp.xz;
  vec2 outwards = normalize(wp.xz);
  float towards = atan(wp.z, wp.x);
  float onShore = 1.0 - step(islandR(towards) + SHORE_STRIP_WITHIN, length(wp.xz));
  vec4 crestPlace = crestPlaceAt(outwards, towards, onShore);
  float behindCrest = length(wp.xz) - crestPlace.x;
  float insideStrip = min(behindCrest + ofBreak(STRIPS_AHEAD, onShore), ofBreak(STRIPS_BEHIND, onShore) - behindCrest);
  vMainBore = vec4(0.0);
  vOtherBore = vec4(0.0);
  vWaveAhead = vec4(0.0);
  #endif
  #ifdef WATER_IS_LAGOON
  {
    vec2 p = wp.xz;
    float th = atan(p.y, p.x);
    float offBeach = lagoonOffBeach(p, th);
    vec4 chop = chopInLagoon(p, uTime, th, offBeach, length(wp.xyz - cameraPosition));
    // (the hard limit, as below)
    float limited = clamp(chop.x, -2.5, 5.0);
    float isWithinLimit = (abs(limited - chop.x) < 1e-5) ? 1.0 : 0.0;
    wp.y = isWithinLimit > 0.5 ? uSeaLevel + limited : uSeaLevel;
    vWaterNormal = isWithinLimit > 0.5 ? normalize(vec3(-chop.y, 1.0, -chop.z)) : vec3(0.0, 1.0, 0.0);
    vWaterBehind = isWithinLimit > 0.5 ? waterBehindWave(chop.x) : 100.0;
    vWaveState = isWithinLimit > 0.5 ? vec4(0.0, offBeach, 0.0, chop.w) : vec4(0.0, 60.0, 0.0, 0.0);
  }
  #else
  if (IS_FLAT_SHEET < 0.5) {
    vec2 p = wp.xz;
    float th = atan(p.y, p.x);
    vec4 shore = shoreRoundAbout(p, th);
    vec2 swash = swashIn(th, uTime, shore.z);
    vec2 stepOut = p / max(length(p), 1e-3) * SLOPE_STEP;
    vec4 wave = waveByShore(p, uTime, th, shore, swash);
    vec4 alongX = waveByShore(p + vec2(SLOPE_STEP, 0.0), uTime, th, shoreFurtherOut(shore, stepOut.x), swash);
    vec4 alongZ = waveByShore(p + vec2(0.0, SLOPE_STEP), uTime, th, shoreFurtherOut(shore, stepOut.y), swash);
    vec3 chop = chopAt(p, uTime, wave.x, th, shore, length(wp.xyz - cameraPosition));
    float height = wave.x + chop.x;

    // The hard limit: the water stays within a few metres of its still level. If the GPU returns anything outside
    // that (huge, infinite or not-a-number), the vertex is simply left at rest, so no triangle can ever be stretched
    // across the scene.
    float limited = clamp(height, -2.5, 5.0);
    float isWithinLimit = (abs(limited - height) < 1e-5) ? 1.0 : 0.0;
    wp.y = isWithinLimit > 0.5 ? uSeaLevel + limited : uSeaLevel;
    vWaterNormal = isWithinLimit > 0.5
      ? normalize(vec3((wave.x - alongX.x) / SLOPE_STEP - chop.y, 1.0, (wave.x - alongZ.x) / SLOPE_STEP - chop.z))
      : vec3(0.0, 1.0, 0.0);
    vWaterBehind = isWithinLimit > 0.5 ? waterBehindWave(height) : 100.0;
    // (a vertex left at rest is drawn as plain water, out past the surf)
    vWaveState = isWithinLimit > 0.5 ? vec4(foamBeingMade(wave.y), shore.y, wave.x, chop.x / chopsTypicalHeight(vec4(1.0), vec4(1.0))) : vec4(0.0, 60.0, 0.0, 0.0);
    #ifdef WATER_STANDS_STEEP
    vec2 alongReef = vec2(-outwards.y, outwards.x);
    vec2 heights = heightsOfBoth(wave.y);
    vec2 byMainCrest = squareToCrest(behindBoresCrest(wave.z),
      vec2(behindBoresCrest(alongX.z), behindBoresCrest(alongZ.z)), SLOPE_STEP, alongReef);
    vec2 byOtherCrest = squareToCrest(behindBoresCrest(wave.w),
      vec2(behindBoresCrest(alongX.w), behindBoresCrest(alongZ.w)), SLOPE_STEP, alongReef);
    vMainBore = vec4(boreIsWhite(wave.z) * isWithinLimit, byMainCrest.x, heights.x, byMainCrest.y);
    vOtherBore = vec4(boreIsWhite(wave.w) * isWithinLimit, byOtherCrest.x, heights.y, byOtherCrest.y);
    vWaveAhead = vec4(-behindCrest, heights.x, mainTurnedWhite(wave.y), toldOfWave(crestPlace.w, heights.x, p) * isWithinLimit);
    #endif
  }
  #endif
  vWaterPosition = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #ifdef WATER_STANDS_STEEP
  // Where the two overlap the breaker's is the one seen: at one height, now the one showed and now the other, and from
  // high up the strip's edges flickered. This one is drawn where it lies, but is tested as if it lay behind.
  vec3 fromEye = wp.xyz - cameraPosition;
  float away = max(length(fromEye), 0.1);
  // (wherever the breaker's is drawn, and so also where a wave is being let go and both are, whole)
  float liesUnderBreaker = clamp(insideStrip + 1.0, 0.0, 1.0) * uBreakerShown
    * smoothstep(0.5 * HELD_TO_BE_DRAWN, HELD_TO_BE_DRAWN, crestPlace.w);
  // (But no lower than a share of the way to the floor: over a hand's depth of water it lay behind the reef just outside
  // the breaker's edge, and a wedge of bare reef flashed there for a thirtieth of a second as each wave ran in.)
  float deepHere = max(texture2D(uSeaFloor, wp.xz / SEA_PICTURE_SPAN + 0.5).z + wp.y - uSeaLevel, 0.0);
  float countsLower = min(OVERLAP_COUNTS_LOWER + OVERLAP_LOWER_WITH_DISTANCE * away, OVERLAP_LOWER_OF_DEPTH * deepHere)
    * liesUnderBreaker;
  float countsFurther = countsLower / max(abs(fromEye.y) / away, OVERLAP_FLATTEST_SIGHT);
  vec4 tested = projectionMatrix * viewMatrix * vec4(wp.xyz + fromEye / away * countsFurther, 1.0);
  // (not for a corner beside the eye or behind it, whose depth is nobody's)
  gl_Position.z = mix(gl_Position.z, tested.z / max(tested.w, 0.1) * gl_Position.w, step(1.0, gl_Position.w));
  // (Left out only where the breaker's mesh is sure to be: that one goes on until there is hardly a crest to follow,
  // and the two lie on each other there. Where this one was left out as soon, a sliver of neither showed.)
  #ifdef WATER_LEAVES_STRIP_BY_DOT
  float isLeftOut = step(HELD_TO_BE_LEFT_OUT, crestPlace.w) * uBreakerShown;
  // (A corner with no crest to follow counts as far outside the strip, and not as on its edge: a triangle from it to a
  // corner within the strip was left out nearly whole, and from the air, where triangles are 20 m wide, a dark wedge
  // of bare floor went round the reef with each wave.)
  vStrip = mix(FAR_OUTSIDE_STRIP, insideStrip, isLeftOut);
  #else
  float isLeftOut = step(HELD_TO_TAKE_TRIANGLES, crestPlace.w) * uBreakerShown;
  float leftOutFrom = ofBreak(LEFT_OUT_FROM, onShore) + ROWS_DRAW_APART * max(vWaveState.y - ROWS_DRAW_APART_FROM, 0.0);
  gl_Position.z += BEYOND_ALL_SIGHT * step(leftOutFrom, insideStrip) * isLeftOut;
  #endif
  #endif
}
