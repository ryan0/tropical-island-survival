// The breaker's own mesh: a strip that keeps to the crest of the groundswell's wave as it comes in over the reef,
// breaks and runs on as white water. Along that strip it is the sea: the sea's mesh leaves it out (crest-place.glsl).
// Its rows lie close where the wave is steep, and go with the crest, where the sea's lie still and let it pass.
//
// Everywhere it is the wave model's own surface (waveF), so that at its two edges it and the sea are one. Where a wave
// throws a lip, the rows on its front move from that surface to the front's cross-section (breaker-shapes.ts): the
// face stands up hollow, and the rows that lay crowded under the crest are thrown out ahead of it as the lip, with two
// sides and a thickness; it falls, lands and is thrown up again as a mass of white water; and the rows go back to the
// model's own low front of white water as that takes over.
//
// The mesh carries position and nothing else: (x, z) is the unit vector outwards from the atoll's centre, and y is how
// far along the strip's cross-section this row lies, from its edge ahead of the wave (0) to its edge behind (1).
//
// Needs the wave model's defines (see waves.glsl) and the MAIN_SWELL ones (crest-place.glsl, breaker-state.glsl), those
// of breaker-front.glsl, and the shares of the path that breaker-shapes.ts gives out, SHAPE_FACE_ENDS,
// SHAPE_UNDERSIDE_ENDS and SHAPE_TIP_ENDS (water-materials.ts).
//
// Read docs/DEVICE_NOTES.md first: no function here has out or inout parameters, there are no loops, and nothing
// branches once the position is put together. The hard limit keeps a bad vertex from being flung away.

uniform float uTime;    // seconds on the clock the waves run by
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uWind;    // the wind's strength, 0 (none) to 1 (high)
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)
uniform sampler2D uBreakerShapes;    // the front's cross-sections (breaker-shapes.ts)
uniform sampler2D uBillows;    // the billows of white water (billows-picture.ts)

// (`centroid`: water.frag.glsl says why.)
centroid varying vec3 vWaterPosition;      // this point's position in the world
centroid varying vec3 vWaterNormal;      // the surface's normal
centroid varying vec3 vWaveState;   // (foam being made 0..1, metres off the beach, height above still water)
centroid varying vec2 vWaterAtRest;    // where this water lies on the still sea (x, z): the foam it carries is read there
centroid varying float vWaterCarried;  // how far the wave has carried this water along with it, in metres
centroid varying float vWaterBehind;   // metres of water behind the surface, level with it (see water.frag.glsl)
centroid varying float vStrip;   // the breaker's strip: above 0.5 a point is this mesh's to draw (see water.frag.glsl)
centroid varying vec3 vWhiteMass;      // the piled white water: (how far this is it, metres along the cross-section, how high up
                              // its front, 0 at its foot to 1 at its top)
centroid varying vec4 vBore;    // a broken wave: (how white it is here, 0..1; metres behind its crest; its height in metres;
                       // metres along the reef to where its crest is)
centroid varying vec4 vLip;    // the lip while it falls: (how far out along it, 0 at the crest to 1 at its tip; metres from its
                      // tip; how far this is it, 0 to 1; how far its edge is torn, 0 to 1)

#include "waves"
#include "crest-place"
#include "breaker-state"
#include "billows"
#include "../shaders/shared/noise"
#include "breaker-front"

// On the wave model's own surface, the front's foot lies so many of the wave's heights ahead of its crest (and no
// further than so many metres), and the rows that will be its lip begin so many ahead.
const float FOOT_AHEAD = 2.1;
const float FOOT_AHEAD_AT_MOST = 7.5;
const float LIP_ROWS_AHEAD = 0.35;
// The front leaves the surface over this much of the strip, from its foot.
const float LEAVES_OVER = 0.10;
// Slopes are measured between places this far apart along the strip, and over this many metres of the sea.
const float PLACES_APART = 0.012;
const float SLOPE_STEP = 0.15;
// How much water lies behind the front, level with a point of it, as a share of the wave's height: the lip is a sheet
// this thick; the wave's body is as thick as its crest at the top, and thicker by BODY_WIDENS for each height below it
// (its back is a long slope).
const float LIP_SHEET = 0.14;
const float CREST_THICK = 0.22;
const float BODY_WIDENS = 2.6;
// The lip falls unevenly along the crest: by up to half this much of its fall sooner or later, in stretches this many
// metres long. (Not in shorter ones: the mesh's columns draw those as stairs.)
const float LIP_UNEVEN = 0.26;
const float LIP_UNEVEN_ACROSS = 3.4;
// Its very edge is so white as soon as it is thrown.
const float LIP_EDGE_WHITE = 0.62;
// Thrown and fallen, the lip is so many wave heights long from the crest to its tip; and what is drawn on it is drawn
// over the crest too, so many wave heights down its back.
const vec2 LIP_LONG = vec2(0.25, 1.35);
const float LIP_OVER_CREST = 0.45;
// A high wind from behind a wave whitens its lip sooner, by this share of its fall.
const float LIP_BLOWN_WHITE = 0.9;
// It thins to a sheet between these shares of the way out.
const vec2 LIP_THINS = vec2(0.10, 0.55);
// Its edge tears between the first two of these moments, on the wave's own clock (it lands at 1), and is whole again
// between the last two: once it touches the water before it, a gap in it would be a gap in the sea.
const vec4 LIP_TEARS = vec4(0.45, 0.72, 0.84, 0.94);

// How far ahead of the crest a row lies on the wave model's own surface, in metres: below 0 behind it.
float liesAhead(float partWay, float waveHeight) {
  float foot = min(FOOT_AHEAD * waveHeight, FOOT_AHEAD_AT_MOST);
  float lipRows = LIP_ROWS_AHEAD * waveHeight;
  float lipFrom = mix(FRONT_LIES.x, FRONT_LIES.y, SHAPE_FACE_ENDS);
  float onRun = clamp(partWay / FRONT_LIES.x, 0.0, 1.0);
  float onFace = clamp((partWay - FRONT_LIES.x) / (lipFrom - FRONT_LIES.x), 0.0, 1.0);
  float onLip = clamp((partWay - lipFrom) / (FRONT_LIES.y - lipFrom), 0.0, 1.0);
  float onBack = clamp((partWay - FRONT_LIES.y) / (1.0 - FRONT_LIES.y), 0.0, 1.0);
  // (the back's rows lie closer the nearer the crest)
  return STRIP_AHEAD - (STRIP_AHEAD - foot) * onRun - (foot - lipRows) * onFace - lipRows * onLip
    - STRIP_BEHIND * onBack * (0.35 + 0.65 * onBack);
}

void main() {
  vec2 outwards = position.xz;
  float partWay = position.y;
  float th = atan(outwards.y, outwards.x);

  // The crest, and how the wave breaks there.
  vec4 crestPlace = crestPlaceAt(outwards, th);
  vec2 heading = crestPlace.yz;
  vec2 crestPoint = outwards * crestPlace.x;
  vec4 breaking = breakingAt(crestPoint, uTime);
  // (The lip is not thrown all along at once: here a stretch of it is a little ahead and there one hangs back, and its
  // edge comes down as a ragged fringe.)
  float lipInTheAir = smoothstep(0.0, 0.35, breaking.x) * (1.0 - smoothstep(0.8, 1.0, breaking.x));
  float alongCrest = th * crestPlace.x;
  float crestStage = breaking.x
    + LIP_UNEVEN * lipInTheAir * (noise(vec2(alongCrest / LIP_UNEVEN_ACROSS, 3.1)) - 0.5);
  float plunging = breaking.y;
  float waveHeight = max(breaking.z, 0.1);
  float hollowness = hollownessOf(breaking.w, heading);

  // This row on the wave model's own surface.
  float ahead = liesAhead(partWay, waveHeight);
  vec2 atRest = crestPoint - outwards * ahead;
  vec4 sea = waveF(atRest, uTime);
  vec4 seaOutwards = waveF(atRest + outwards * SLOPE_STEP, uTime);
  float seaRisesOutwards = (seaOutwards.x - sea.x) / SLOPE_STEP;
  vec2 along = vec2(-outwards.y, outwards.x);
  vec4 seaAlong = waveF(atRest + along * SLOPE_STEP, uTime);
  float seaRisesAlong = (seaAlong.x - sea.x) / SLOPE_STEP;

  // And on the front of a wave that has stood up. How far it is there rather than on the surface: by how far the wave
  // has stood up, and less near its foot, where the front leaves the surface.
  float crestLevel = waveF(crestPoint, uTime).x;
  vec4 onFront = frontPoint(partWay, crestStage, hollowness);
  float isHeld = smoothstep(HELD_TO_STAND.x, HELD_TO_STAND.y, crestPlace.w);
  float stoodUp = standsAsBreaker(crestStage) * plunging * isHeld;
  float landed = landedAt(crestStage);
  onFront.y *= towerOfMass(alongCrest, partWay, landed);
  float ofFront = stoodUp * smoothstep(FRONT_LIES.x, FRONT_LIES.x + LEAVES_OVER, partWay)
    * step(partWay, FRONT_LIES.y);
  vec2 frontPlace = crestPoint + heading * onFront.x * waveHeight;
  float frontLevel = crestLevel + (onFront.y - 1.0) * waveHeight;
  vec2 p = mix(atRest, frontPlace, ofFront);
  float height = mix(sea.x, frontLevel, ofFront);

  // The way the surface faces: out of the cross-section, along the strip (ahead, up).
  float aheadBefore = liesAhead(partWay - PLACES_APART, waveHeight);
  float aheadAfter = liesAhead(partWay + PLACES_APART, waveHeight);
  vec2 alongSea = vec2(aheadAfter - aheadBefore, -seaRisesOutwards * (aheadAfter - aheadBefore));
  vec2 alongFront = (frontPoint(partWay + PLACES_APART, crestStage, hollowness).xy
    - frontPoint(partWay - PLACES_APART, crestStage, hollowness).xy) * waveHeight;
  vec2 alongSection = mix(alongSea, alongFront, ofFront);
  vec2 outOfSection = vec2(alongSection.y, -alongSection.x) / max(length(alongSection), 1e-4);

  // The billows of white water: on the mass a landed lip throws up, and on the front and the top of all white water.
  float upTheFront = clamp(onFront.y, 0.0, 1.0);
  float whiteHere = whiteHasClimbed(crestStage, upTheFront);
  float ofMass = ofFront * landed;
  float overItsBack = smoothstep(0.80, 0.93, partWay);
  float onHeap = isHeld * smoothstep(FRONT_LIES.x, FRONT_LIES.x + 0.10, partWay) * (1.0 - overItsBack);
  float heapStands = isHeld * brokenAt(crestStage) * smoothstep(0.30, 0.55, waveHeight);
  float ofWhiteWater = onHeap * heapStands;
  // (Only what is white already stands out: the clear water still at the crest was smooth hills.)
  float billowing = max(ofMass, ofWhiteWater) * whiteHere;
  // (metres along the crest, and along the cross-section from the crest: down its front, and out over its back)
  // (Off the heap, and once it is let go, the white water is a bore's, and is measured as one: so does the sea's mesh.
  // At the heap's foot, where neither is white, the one measure gives way to the other at once: blended there, they
  // folded the pattern into arcs.)
  float byHeap = isHeld * step(FRONT_LIES.x, partWay) * (1.0 - overItsBack);
  float alongHeap = -(partWay < FRONT_LIES.y ? onFront.w * waveHeight : ahead);
  vec2 byCrest = squareToCrest(sea.z, vec2(seaOutwards.z, seaAlong.z), SLOPE_STEP, vec2(0.0, 1.0));
  float alongTheSection = mix(boreAlongSection(byCrest.x), alongHeap, byHeap);
  float outBy = billowing * billowsStandOut(th, alongTheSection) * waveHeight;
  p += heading * outOfSection.x * outBy;
  height += outOfSection.y * outBy;

  // The hard limit: a vertex stays inside a box around its place at rest. If the GPU returns anything outside it
  // (huge, infinite or not-a-number), the vertex is left there and not shown.
  vec3 rest = vec3(outwards.x * crestPlace.x, uSeaLevel, outwards.y * crestPlace.x);
  vec3 displacement = vec3(p.x, uSeaLevel + height, p.y) - rest;
  vec3 limited = clamp(displacement, vec3(-20.0, -4.0, -20.0), vec3(20.0, 11.0, 20.0));
  vec3 excess = abs(limited - displacement);
  float isWithinLimit = (excess.x + excess.y + excess.z < 1e-5) ? 1.0 : 0.0;
  vec3 placed = isWithinLimit > 0.5 ? rest + limited : rest;
  gl_Position = projectionMatrix * viewMatrix * vec4(placed, 1.0);
  vWaterPosition = placed;
  vWaterAtRest = atRest;
  vWaterCarried = onFront.z * waveHeight * ofFront;
  vStrip = crestPlace.w * isWithinLimit;

  // (The normal is the smooth cross-section's: the shader that lights the billows tilts it by their picture.)
  // (On the sea's own surface it is the sea's own normal, with its slope along the crest too: without that the strip
  // mirrored a little otherwise than the sea beside it, and its reflections jumped as it changed hands.)
  vec3 facingOnFront = vec3(heading.x * outOfSection.x, outOfSection.y, heading.y * outOfSection.x);
  vec2 seaRises = outwards * seaRisesOutwards + along * seaRisesAlong;
  vec3 facingOnSea = normalize(vec3(-seaRises.x, 1.0, -seaRises.y));
  vec3 facing = mix(facingOnSea, facingOnFront, ofFront);
  vWaterNormal = isWithinLimit > 0.5 ? facing / max(length(facing), 1e-4) : vec3(0.0, 1.0, 0.0);

  // (The white mass's top is not torn into gaps, nor the lip's edge but while it hangs over water, lipTears: this mesh is
  // all the sea there is here, and a gap in it shows the reef through the wave. The cloud gives them their soft edge:
  // surf-cloud.vert.glsl.)
  float tipAt = mix(FRONT_LIES.x, FRONT_LIES.y, 0.5 * (SHAPE_UNDERSIDE_ENDS + SHAPE_TIP_ENDS));
  float fromTip = abs(partWay - tipAt);

  // Foam. The lip whitens as it falls, from its tip back towards the crest: its edge breaks up, while by the crest it
  // is a clear sheet until it lands. Once it has landed the white spreads from where it landed: the front of the mass
  // is white at once, its rear and the wave's crest behind it a little later, as the wave falls in.
  float lipFrom = mix(FRONT_LIES.x, FRONT_LIES.y, SHAPE_FACE_ENDS);
  float onLip = step(lipFrom, partWay) * step(partWay, FRONT_LIES.y);
  float outAlongLip = 1.0 - clamp(fromTip / (0.5 * (FRONT_LIES.y - lipFrom)), 0.0, 1.0);
  float lipFall = clamp(crestStage, 0.0, 1.0);
  // (sooner where the wind blows it down)
  float blownDown = LIP_BLOWN_WHITE * max(windWith(heading), 0.0);
  float lipWhitens = onLip * smoothstep(0.32, 0.92, lipFall * (0.62 + 0.56 * outAlongLip + blownDown));
  float edgeWhitens = LIP_EDGE_WHITE * onLip * smoothstep(0.02, 0.22, lipFall) * smoothstep(0.55, 0.9, outAlongLip);
  lipWhitens = max(lipWhitens, edgeWhitens);
  float behindTheTip = clamp((partWay - tipAt) / (FRONT_LIES.y - tipAt), 0.0, 1.0);
  float massWhitens = smoothstep(1.0 + 0.2 * behindTheTip, SHAPE_BURST_FORMED_BY + 0.35 * behindTheTip, crestStage);
  float foam = max(max(lipWhitens, massWhitens) * ofFront, sea.y);
  vWaveState = vec3(foam, offBeachOf(shoreH(atRest.x, atRest.y)), height);

  float upTheSea = partWay < FRONT_LIES.y ? clamp(1.0 - (crestLevel - sea.x) / waveHeight, 0.0, 1.0) : 1.0;
  // (the rows of the heap go out from the crest the way the wave heads, and are one with it in direction)
  float heapAlongReef = dot(rest.xz - placed.xz, along);
  // (While its heap stands this wave is no bore as well: it had a second foot, a white blade ahead of the first. The
  // other swell's may be, that runs in before it or behind.)
  float isThisWave = 1.0 - smoothstep(1.0, 2.0, abs(sea.z + ahead));
  vBore = vec4(shareIn(sea.w, NO_WAVE_SO_HIGH) * (1.0 - heapStands * isThisWave), byCrest.x,
    metresIn(sea.w, NO_WAVE_SO_HIGH), mix(byCrest.y, heapAlongReef, byHeap));
  vWhiteMass = vec3(billowing, alongTheSection, mix(upTheSea, upTheFront, ofFront));

  float lipLong = mix(LIP_LONG.x, LIP_LONG.y, lipFall) * waveHeight;
  float overCrest = max(partWay - FRONT_LIES.y, 0.0) / (1.0 - FRONT_LIES.y) * STRIP_BEHIND;
  float isLip = stoodUp * smoothstep(0.02, 0.18, lipFall) * (1.0 - whiteHere)
    * (partWay < FRONT_LIES.y ? onLip : 1.0 - smoothstep(0.0, LIP_OVER_CREST * waveHeight, overCrest));
  float lipTears = smoothstep(LIP_TEARS.x, LIP_TEARS.y, crestStage) * (1.0 - smoothstep(LIP_TEARS.z, LIP_TEARS.w, crestStage))
    * smoothstep(0.7, 0.95, isLip);
  vLip = vec4(outAlongLip, (1.0 - outAlongLip) * lipLong + overCrest, isLip, lipTears);

  float bodyBehind = CREST_THICK + BODY_WIDENS * (1.0 - upTheFront);
  // (where the lip bends over the crest the whole wave is behind it: it thins to a sheet on its way out)
  float isSheet = onLip * smoothstep(0.0, 0.3, lipFall) * smoothstep(LIP_THINS.x, LIP_THINS.y, outAlongLip);
  float behindFront = waveHeight * mix(bodyBehind, LIP_SHEET, isSheet);
  vWaterBehind = mix(waterBehindWave(height), behindFront, smoothstep(0.2, 0.9, ofFront));
}
