// This row on the front of a wave that has stood up, and the way the surface faces there.
//
// Goes by on-the-sea.glsl. Sets ofFront, how far the row is on the front rather than on the sea's own surface; onFront, its
// place there (frontPoint, breaker-front.glsl), and frontAhead, how far ahead that is without the lobes; p (x and z) and
// height, where the row stands; crestLevel, frontHeight and frontLevel; and outOfSection, the way out of the cross-section
// (ahead, up).

// Which way the front faces is measured between places this far apart along the strip.
const float PLACES_APART = 0.012;

float crestLevel = levels.x;
float frontHeight = heightOfFront(crestLevel, levels.y, waveHeight);
vec4 onFront = frontPoint(partWay, crestStage, heaviness);
onFront.y *= towerOfMass(alongCrest, partWay, landed);
float frontAhead = onFront.x;
onFront.xw += lobeOfMass(alongCrest, partWay, crestStage, heaviness) * vec2(1.0, LOBES_LENGTHEN);
// How far it is there rather than on the surface: by how far the wave has stood up, and less near its foot, where the
// front leaves the surface.
float ofFront = stoodUp * smoothstep(FRONT_LIES.x, FRONT_LIES.x + leavesOver, partWay)
  * step(partWay, FRONT_LIES.y);
vec2 frontPlace = crestPoint + heading * onFront.x * waveHeight;
float frontLevel = crestLevel + (onFront.y - 1.0) * frontHeight;
vec2 p = mix(atRest, frontPlace, ofFront);
float height = mix(seaLevelHere, frontLevel, ofFront);
float highUp = clamp(1.0 - (crestLevel - height) / waveHeight, 0.0, 1.0) * (1.0 - smoothstep(0.86, 0.98, partWay));
height += chopOnCrest(alongCrest, uWind) * highUp * highUp * waveHeight * isHeld;

// The way the surface faces: out of the cross-section, along the strip (ahead, up).
float aheadBefore = liesAhead(partWay - PLACES_APART, waveHeight, foot, onShore);
float aheadAfter = liesAhead(partWay + PLACES_APART, waveHeight, foot, onShore);
vec2 alongSea = vec2(aheadAfter - aheadBefore, -seaRisesOutwards * (aheadAfter - aheadBefore));
vec2 alongFront = (frontPoint(partWay + PLACES_APART, crestStage, heaviness).xy
  - frontPoint(partWay - PLACES_APART, crestStage, heaviness).xy) * vec2(waveHeight, frontHeight);
vec2 alongSection = mix(alongSea, alongFront, ofFront);
vec2 outOfSection = vec2(alongSection.y, -alongSection.x) / max(length(alongSection), 1e-4);
