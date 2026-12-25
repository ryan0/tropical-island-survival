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
// There are two such strips, for its waves break twice: on the reef, and what is left of them on the sand, a third as
// high (crest-place.glsl). All that is said here of a wave goes for both.
//
// The mesh carries position and nothing else: (x, z) is the unit vector outwards from the atoll's centre, and y is how
// far along the strip's cross-section this row lies, from its edge ahead of the wave (0) to its edge behind (1); and 2
// more on the shore.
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
centroid varying vec4 vWaveState;   // (foam being made 0..1, metres off the beach, how high the swells lift the water, and
                      // how high the wind's chop does)
centroid varying vec2 vWaterAtRest;    // where this water lies on the still sea (x, z): the foam it carries is read there
centroid varying float vWaterCarried;  // how far the wave has carried this water along with it, in metres
centroid varying float vWaterBehind;   // metres of water behind the surface, level with it (see water.frag.glsl)
centroid varying float vStrip;   // how well a crest is held here, and of which wave (held-crest.glsl)
centroid varying vec3 vWhiteMass;      // the piled white water: (how far this is it, metres along the cross-section, how high up
                              // its front, 0 at its foot to 1 at its top)
centroid varying vec4 vWaveAhead;    // the big wave coming in on this water: (metres from here to its crest; its height in
                       // metres; how far it has turned white, 0..1; how much this water has to do with it, 0..1)
// A broken wave of each swell: (how white it is here, 0..1; metres behind its crest; its height in metres; metres along the
// reef to where its crest is).
centroid varying vec4 vMainBore;
centroid varying vec4 vOtherBore;
centroid varying vec4 vLip;    // the lip while it falls: (how far out along it, 0 at the crest to 1 at its tip; metres from its
                      // tip; how far this is it, 0 to 1, or below 0 how far this is the face in its shade; how far its edge is
                      // torn, 0 to 1)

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
// But white water stands up out of the sea with a blunt foot: over so little, which is one row of the mesh. And it is
// white from the next row on, so between these beyond its foot: a row that lay half on the sea was a pale ledge there.
const float WHITE_LEAVES_OVER = 0.01;
const vec2 WHITE_FROM = vec2(0.010, 0.027);
// So near its foot, as a share of the strip, its billows only stand out, and as they lie from the second.
const vec2 BILLOWS_DRAW_IN_FROM = vec2(0.05, 0.30);
// Slopes are measured between places this far apart along the strip, and over this many metres of the sea.
const float PLACES_APART = 0.012;
const float SLOPE_STEP = 0.15;
// How much water lies behind the front, level with a point of it, as a share of the wave's height: the lip is a sheet
// this thick; the wave's body is as thick as its crest at the top, and thicker by BODY_WIDENS for each height below it
// (its back is a long slope).
const float LIP_SHEET = 0.14;
const float CREST_THICK = 0.22;
const float BODY_WIDENS = 2.6;
// Its very edge is so white as soon as it is thrown.
const float LIP_EDGE_WHITE = 0.62;
// Thrown and fallen, the lip is so many wave heights long from the crest to its tip; and what is drawn on it is drawn
// over the crest too, so many wave heights down its back. (Less far, the foam that lies behind showed over a clear crest
// as a white line drawn along it.)
const vec2 LIP_LONG = vec2(0.25, 1.35);
const float LIP_OVER_CREST = 1.5;
// A high wind from behind a wave whitens its lip sooner, by this share of its fall.
const float LIP_BLOWN_WHITE = 0.9;
// It thins to a sheet between these shares of the way out.
const vec2 LIP_THINS = vec2(0.10, 0.55);
// Its edge tears between the first two of these moments, on the wave's own clock (it lands at 1), and is whole again
// between the last two: once it touches the water before it, a gap in it would be a gap in the sea.
const vec4 LIP_TEARS = vec4(0.45, 0.72, 0.84, 0.94);
// The face is in the lip's shade from so far short of its tip, to so far beyond it, in wave heights.
const vec2 UNDER_LIP_FADES = vec2(0.10, 0.35);
// The hollow closes between these moments of the wave's own clock.
const vec2 HOLLOW_CLOSES = vec2(0.88, 0.98);
// Its underside is drawn then as the sheet is this far out along it, 0 to 1.
const float UNDERSIDE_AS_SHEET = 0.55;

// How far ahead of the crest a row lies on the wave model's own surface, in metres: below 0 behind it.
float liesAhead(float partWay, float waveHeight, float foot, float onShore) {
  float lipRows = LIP_ROWS_AHEAD * waveHeight;
  float lipFrom = mix(FRONT_LIES.x, FRONT_LIES.y, SHAPE_FACE_ENDS);
  float onRun = clamp(partWay / FRONT_LIES.x, 0.0, 1.0);
  float onFace = clamp((partWay - FRONT_LIES.x) / (lipFrom - FRONT_LIES.x), 0.0, 1.0);
  float onLip = clamp((partWay - lipFrom) / (FRONT_LIES.y - lipFrom), 0.0, 1.0);
  float onBack = clamp((partWay - FRONT_LIES.y) / (1.0 - FRONT_LIES.y), 0.0, 1.0);
  // (the back's rows lie closer the nearer the crest)
  float stripAhead = ofBreak(STRIPS_AHEAD, onShore);
  return stripAhead - (stripAhead - foot) * onRun - (foot - lipRows) * onFace - lipRows * onLip
    - ofBreak(STRIPS_BEHIND, onShore) * onBack * (0.35 + 0.65 * onBack);
}

void main() {
  vec2 outwards = position.xz;
  float onShore = step(1.5, position.y);
  float partWay = position.y - 2.0 * onShore;
  float th = atan(outwards.y, outwards.x);

  // The crest, and how the wave breaks there.
  vec4 crestPlace = crestPlaceAt(outwards, th, onShore);
  vec2 heading = crestPlace.yz;
  vec2 crestPoint = outwards * crestPlace.x;
  vec4 breaking = breakingAt(crestPoint, uTime, onShore);
  float alongCrest = alongTheCrest(outwards, th, 0.0, onShore);
  float heaviness = heavinessHere(breaking.w, heading);
  float crestStage = stageOfLip(breaking.x, alongCrest, heaviness);
  float waveHeight = max(breaking.z, 0.1);
  // (whether it throws a lip, and whether that falls clear or goes down the face as a roller)
  float throws = throwsLip(heaviness);
  float clear = fallsClear(heaviness);

  // How far the wave stands as a breaker, and its lip has burst into white water.
  float isHeld = smoothstep(HELD_TO_STAND.x, HELD_TO_STAND.y, crestPlace.w);
  float stoodUp = standsAsBreaker(crestStage) * breaking.y * isHeld;
  float landed = landedAt(crestStage, heaviness);

  // This row on the wave model's own surface. (A clear face rises gently out of the trough far ahead; white water has a
  // blunt foot, and starts there: from the trough it had a pale skirt before it.)
  float whiteFoot = frontPoint(FRONT_LIES.x, crestStage, heaviness).x + lobeOfMass(alongCrest, FRONT_LIES.x, crestStage, heaviness);
  float foot = mix(min(FOOT_AHEAD * waveHeight, FOOT_AHEAD_AT_MOST), min(whiteFoot * waveHeight, FOOT_AHEAD_AT_MOST),
    landed * stoodUp);
  float leavesOver = mix(LEAVES_OVER, WHITE_LEAVES_OVER, landed);
  float ahead = liesAhead(partWay, waveHeight, foot, onShore);
  vec2 atRest = crestPoint - outwards * ahead;
  vec4 shore = shoreRoundAbout(atRest, th);
  vec2 swash = swashIn(th, uTime, shore.z);
  vec4 sea = waveByShore(atRest, uTime, th, shore, swash);
  vec4 seaOutwards = waveByShore(atRest + outwards * SLOPE_STEP, uTime, th, shoreFurtherOut(shore, SLOPE_STEP), swash);
  vec2 along = vec2(-outwards.y, outwards.x);
  vec4 seaAlong = waveByShore(atRest + along * SLOPE_STEP, uTime, th, shore, swash);
  float fromEye = length(vec3(crestPoint.x, uSeaLevel, crestPoint.y) - cameraPosition);
  vec3 chop = chopAt(atRest, uTime, th, shore, fromEye) * chopOnBreaker(ahead, stoodUp);
  float seaLevelHere = sea.x + chop.x;
  float seaRisesOutwards = (seaOutwards.x - sea.x) / SLOPE_STEP + dot(chop.yz, outwards);
  float seaRisesAlong = (seaAlong.x - sea.x) / SLOPE_STEP + dot(chop.yz, along);

  // And on the front of a wave that has stood up. How far it is there rather than on the surface: by how far the wave
  // has stood up, and less near its foot, where the front leaves the surface.
  vec4 shoreAtCrest = shoreRoundAbout(crestPoint, th);
  vec4 seaAtCrest = waveByShore(crestPoint, uTime, th, shoreAtCrest, swash);
  float crestLevel = seaAtCrest.x + chopAt(crestPoint, uTime, th, shoreAtCrest, fromEye).x * chopOnBreaker(0.0, stoodUp);
  vec4 onFront = frontPoint(partWay, crestStage, heaviness);
  onFront.y *= towerOfMass(alongCrest, partWay, landed);
  float frontAhead = onFront.x;
  onFront.xw += lobeOfMass(alongCrest, partWay, crestStage, heaviness) * vec2(1.0, LOBES_LENGTHEN);
  float ofFront = stoodUp * smoothstep(FRONT_LIES.x, FRONT_LIES.x + leavesOver, partWay)
    * step(partWay, FRONT_LIES.y);
  vec2 frontPlace = crestPoint + heading * onFront.x * waveHeight;
  float frontLevel = crestLevel + (onFront.y - 1.0) * waveHeight;
  vec2 p = mix(atRest, frontPlace, ofFront);
  float height = mix(seaLevelHere, frontLevel, ofFront);
  float highUp = clamp(1.0 - (crestLevel - height) / waveHeight, 0.0, 1.0) * (1.0 - smoothstep(0.86, 0.98, partWay));
  height += chopOnCrest(alongCrest, uWind) * highUp * highUp * waveHeight * isHeld;

  // The way the surface faces: out of the cross-section, along the strip (ahead, up).
  float aheadBefore = liesAhead(partWay - PLACES_APART, waveHeight, foot, onShore);
  float aheadAfter = liesAhead(partWay + PLACES_APART, waveHeight, foot, onShore);
  vec2 alongSea = vec2(aheadAfter - aheadBefore, -seaRisesOutwards * (aheadAfter - aheadBefore));
  vec2 alongFront = (frontPoint(partWay + PLACES_APART, crestStage, heaviness).xy
    - frontPoint(partWay - PLACES_APART, crestStage, heaviness).xy) * waveHeight;
  vec2 alongSection = mix(alongSea, alongFront, ofFront);
  vec2 outOfSection = vec2(alongSection.y, -alongSection.x) / max(length(alongSection), 1e-4);

  // The billows of white water: on the mass a landed lip throws up, and on the front and the top of all white water.
  float upTheFront = clamp(onFront.y, 0.0, 1.0);
  float ofSplash = inTheSplash(frontAhead, crestStage, heaviness);
  float whiteHere = whiteOnFront(crestStage, partWay, upTheFront, ofSplash, heaviness);
  float ofMass = ofFront * max(landed, rollerIsWhite(crestStage, partWay, heaviness) * (1.0 - clear));
  float overItsBack = smoothstep(0.80, 0.93, partWay);
  float onHeap = isHeld * mix(smoothstep(FRONT_LIES.x, FRONT_LIES.x + LEAVES_OVER, partWay),
    smoothstep(FRONT_LIES.x + WHITE_FROM.x, FRONT_LIES.x + WHITE_FROM.y, partWay), landed) * (1.0 - overItsBack);
  // (While the white goes down a soft wave's face, that is all the white it has: by the wave model's reckoning its foot
  // was white water already.)
  float rollsDown = stoodUp * (1.0 - clear);
  float heapStands = isHeld * max(min(brokenAt(crestStage), mainTurnedWhite(seaAtCrest.y)), rollsDown)
    * smoothstep(0.30, 0.55, waveHeight * mix(1.0, SHORE_WAVE_SMALLER, onShore));
  float ofWhiteWater = onHeap * heapStands;
  // (Only what is white already stands out: the clear water still at the crest was smooth hills.)
  float billowing = max(ofMass, ofWhiteWater) * whiteHere;
  // (metres along the crest, and along the cross-section from the crest: down its front, and out over its back)
  // (Off the heap, and once it is let go, the white water is a bore's, and is measured as one: so does the sea's mesh.
  // At the heap's foot, where neither is white, the one measure gives way to the other at once: blended there, they
  // folded the pattern into arcs.)
  float byHeap = isHeld * step(FRONT_LIES.x, partWay) * (1.0 - overItsBack);
  // (As far as it has sunk back to the sea's own surface its rows lie as they do there, and so are its metres: or they
  // drew the froth out down its front as it sank, into icicles. How far they lie below the crest counts too: the front of
  // a low bore is all but upright, and by the metres ahead alone its foot was one row of the picture drawn down it, a comb.
  // For the same reason the rows where a standing front passes into the sea before it are as much further along as they
  // have come out and down from the front's own place.)
  float leavesFront = stoodUp * (1.0 - smoothstep(FRONT_LIES.x, FRONT_LIES.x + leavesOver, partWay));
  float beyondFront = leavesFront * (max(ahead - onFront.x * waveHeight, 0.0) + max(frontLevel - seaLevelHere, 0.0));
  float alongHeap = -(partWay < FRONT_LIES.y ? mix(ahead + max(crestLevel - seaLevelHere, 0.0), onFront.w * waveHeight, stoodUp) + beyondFront : ahead);
  vec2 byCrest = squareToCrest(behindBoresCrest(sea.z),
    vec2(behindBoresCrest(seaOutwards.z), behindBoresCrest(seaAlong.z)), SLOPE_STEP, vec2(0.0, 1.0));
  // (The billows go a whole number of times round the atoll, and so lie closer on the shore, nearer to its centre than
  // where the waves break: they lie as much closer the other way.)
  float alongTheSection = mix(boreAlongSection(byCrest.x), alongHeap, byHeap)
    * mix(1.0, BILLOWS_TRUE_AT / crestPlace.x, onShore);
  // (Near its foot a billow only stands out: where one drew the front in, the foot was left before it as a ledge.)
  float standOut = billowsStandOut(th, alongTheSection, heaviness, onShore);
  standOut = mix(max(standOut, 0.0), standOut, 
    smoothstep(FRONT_LIES.x + BILLOWS_DRAW_IN_FROM.x, FRONT_LIES.x + BILLOWS_DRAW_IN_FROM.y, partWay));
  float outBy = billowing * standOut * waveHeight;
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
  float held = crestPlace.w * isWithinLimit;
  vStrip = markedByWave(held, outwards, th, onShore);
  vWaveAhead = vec4(ahead, waveHeight, mainTurnedWhite(sea.y), toldOfWave(held, waveHeight, atRest));

  // The lip: from its foot on the face out to its tip and back to the crest; and how far it has fallen.
  float lipFrom = mix(FRONT_LIES.x, FRONT_LIES.y, SHAPE_FACE_ENDS);
  float onLip = step(lipFrom, partWay) * step(partWay, FRONT_LIES.y);
  float outAlongLip = 1.0 - clamp(abs(partWay - LIP_TIP) / (0.5 * (FRONT_LIES.y - lipFrom)), 0.0, 1.0);
  float lipFall = clamp(crestStage, 0.0, 1.0);

  // (The normal is the smooth cross-section's: the shader that lights the billows tilts it by their picture.)
  // (On the sea's own surface it is the sea's own normal, with its slope along the crest too: without that the strip
  // mirrored a little otherwise than the sea beside it, and its reflections jumped as it changed hands.)
  vec3 facingOnFront = vec3(heading.x * outOfSection.x, outOfSection.y, heading.y * outOfSection.x);
  vec2 seaRises = outwards * seaRisesOutwards + along * seaRisesAlong;
  vec3 facingOnSea = normalize(vec3(-seaRises.x, 1.0, -seaRises.y));
  // (Until the lip is thrown its rows stand together at the crest, a rim as high as a finger. It faced the eye and mirrored
  // the dark of the water: a pencil line along the crest. It is lit as the sea's surface is, until there is a lip.)
  float facesOut = 1.0 - smoothstep(0.0, 0.4, outAlongLip) * (1.0 - smoothstep(0.02, 0.18, lipFall));
  vec3 facing = mix(facingOnSea, facingOnFront, ofFront * facesOut);
  vWaterNormal = isWithinLimit > 0.5 ? facing / max(length(facing), 1e-4) : vec3(0.0, 1.0, 0.0);

  // (The white mass's top is not torn into gaps, nor the lip's edge but while it hangs over water, lipTears: this mesh is
  // all the sea there is here, and a gap in it shows the reef through the wave. The cloud gives them their soft edge:
  // surf-cloud.vert.glsl.)
  // Foam. The lip whitens as it falls, from its tip back towards the crest: its edge breaks up, while by the crest it
  // is a clear sheet until it lands. Once it has landed the white spreads from where it landed: the front of the mass
  // is white at once, its rear and the wave's crest behind it a little later, as the wave falls in.
  // (As the hollow closes the lip's underside comes out through the sheet before it. It is drawn as that sheet is by
  // then: clear, as it is nearer the crest, it was a green flap there.)
  float comesThrough = clear * onLip * step(partWay, LIP_TIP) * smoothstep(HOLLOW_CLOSES.x, HOLLOW_CLOSES.y, crestStage);
  outAlongLip = max(outAlongLip, UNDERSIDE_AS_SHEET * comesThrough);
  // (sooner where the wind blows it down)
  float blownDown = LIP_BLOWN_WHITE * max(windWith(heading), 0.0);
  float lipWhitens = onLip * smoothstep(0.32, 0.92, lipFall * (0.62 + 0.56 * outAlongLip + blownDown));
  float edgeWhitens = LIP_EDGE_WHITE * onLip * smoothstep(0.02, 0.22, lipFall) * smoothstep(0.55, 0.9, outAlongLip);
  lipWhitens = max(lipWhitens, edgeWhitens) * throws;
  float behindTheTip = clamp((partWay - LIP_TIP) / (FRONT_LIES.y - LIP_TIP), 0.0, 1.0);
  float massWhitens = smoothstep(1.0 + 0.2 * behindTheTip, SHAPE_BURST_FORMED_BY + 0.35 * behindTheTip, crestStage);
  float whitens = mix(whiteHere, massWhitens * ofSplash, clear);
  // (The wave model whitens the whole front as the lip lands. But the wall of the tube behind that lip is clear water until
  // the splash fills it: it was a pale grey plate.)
  float foamReaches = mix(1.0, whitens, stoodUp * step(partWay, FRONT_LIES.y));
  float foam = max(max(lipWhitens, whitens) * ofFront, foamBeingMade(sea.y) * foamReaches);
  vWaveState = vec4(foam, shore.y, height - chop.x, chop.x);

  float upTheSea = partWay < FRONT_LIES.y ? clamp(1.0 - (crestLevel - seaLevelHere) / waveHeight, 0.0, 1.0) : 1.0;
  // (the rows of the heap go out from the crest the way the wave heads, and are one with it in direction)
  float heapAlongReef = dot(rest.xz - placed.xz, along);
  // (While its heap stands this wave is no bore as well: it had a second foot, a white blade ahead of the first. The wave
  // before it may be one, and the other swell's.)
  float isThisWave = 1.0 - smoothstep(1.0, 2.0, abs(behindBoresCrest(sea.z) + ahead));
  vec2 heights = heightsOfBoth(sea.y);
  vMainBore = vec4(boreIsWhite(sea.z) * (1.0 - max(heapStands, stoodUp) * isThisWave), byCrest.x, heights.x,
    mix(byCrest.y, heapAlongReef, byHeap));
  vec2 byOtherCrest = squareToCrest(behindBoresCrest(sea.w),
    vec2(behindBoresCrest(seaOutwards.w), behindBoresCrest(seaAlong.w)), SLOPE_STEP, vec2(0.0, 1.0));
  // (Nor is the other swell's drawn on this one's front: its white was a square patch there.)
  vOtherBore = vec4(boreIsWhite(sea.w) * (1.0 - ofFront), byOtherCrest.x, heights.y, byOtherCrest.y);
  vWhiteMass = vec3(billowing, alongTheSection, mix(upTheSea, upTheFront, ofFront));

  float lipLong = mix(LIP_LONG.x, LIP_LONG.y, lipFall) * waveHeight;
  float overCrest = max(partWay - FRONT_LIES.y, 0.0) / (1.0 - FRONT_LIES.y) * ofBreak(STRIPS_BEHIND, onShore);
  float isLip = stoodUp * throws * smoothstep(0.02, 0.18, lipFall) * (1.0 - whiteHere)
    * (partWay < FRONT_LIES.y ? onLip : 1.0 - smoothstep(0.0, LIP_OVER_CREST * waveHeight, overCrest));
  float lipTears = smoothstep(LIP_TEARS.x, LIP_TEARS.y, crestStage) * (1.0 - smoothstep(LIP_TEARS.z, LIP_TEARS.w, crestStage))
    * smoothstep(0.7, 0.95, isLip);
  // (Below 0 where the lip hangs over the face, by how far it is under it: it stands in its shade there.)
  float lipReaches = frontPoint(LIP_TIP, crestStage, heaviness).x;
  float underLip = stoodUp * throws * (1.0 - onLip) * step(partWay, lipFrom) * smoothstep(0.08, 0.45, lipFall)
    * (1.0 - smoothstep(lipReaches - UNDER_LIP_FADES.x, lipReaches + UNDER_LIP_FADES.y, onFront.x)) * (1.0 - whiteHere);
  vLip = vec4(outAlongLip, (1.0 - outAlongLip) * lipLong + overCrest, isLip - underLip, lipTears);

  float bodyBehind = CREST_THICK + BODY_WIDENS * (1.0 - upTheFront);
  // (where the lip bends over the crest the whole wave is behind it: it thins to a sheet on its way out)
  float isSheet = throws * onLip * smoothstep(0.0, 0.3, lipFall) * smoothstep(LIP_THINS.x, LIP_THINS.y, outAlongLip);
  float behindFront = waveHeight * mix(bodyBehind, LIP_SHEET, isSheet);
  vWaterBehind = mix(waterBehindWave(height), behindFront, smoothstep(0.2, 0.9, ofFront));
}
