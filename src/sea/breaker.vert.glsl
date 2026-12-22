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
// Needs the wave model's defines (see waves.glsl) and the MAIN_SWELL ones (crest-place.glsl, breaker-state.glsl);
// SHAPE_PLACES, SHAPE_FIRST_STAGE, SHAPE_LAST_STAGE, and the shares of the path that breaker-shapes.ts gives out,
// SHAPE_FACE_ENDS, SHAPE_UNDERSIDE_ENDS, SHAPE_TIP_ENDS and SHAPE_BURST_FORMED_BY (water-materials.ts).
//
// Read docs/DEVICE_NOTES.md first: no function here has out or inout parameters, there are no loops, and nothing
// branches once the position is put together. The hard limit keeps a bad vertex from being flung away.

uniform float uTime;    // seconds on the clock the waves run by
uniform float uSeaLevel;   // the height of the still sea surface
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)
uniform sampler2D uBreakerShapes;    // the front's cross-sections (breaker-shapes.ts)
uniform sampler2D uBillows;    // the billows of white water (billows-picture.ts)

varying vec3 vWaterPosition;      // this point's position in the world
varying vec3 vWaterNormal;      // the surface's normal
varying vec3 vWaveState;   // (foam being made 0..1, metres off the beach, height above still water)
varying vec2 vWaterAtRest;    // where this water lies on the still sea (x, z): the foam it carries is read there
varying float vWaterBehind;   // metres of water behind the surface, level with it (see water.frag.glsl)
varying float vStrip;   // the breaker's strip: above 0.5 a point is this mesh's to draw (see water.frag.glsl)
varying float vTornEdge;      // how near the torn edge of the falling lip this is, 0 to 1 (torn-edge.glsl)
varying vec3 vWhiteMass;      // the piled white water: (how far this is it, metres along the cross-section, how high up
                              // its front, 0 at its foot to 1 at its top)

#include "waves"
#include "crest-place"
#include "breaker-state"
#include "billows"
#include "../shaders/shared/noise"

// The strip's rows: the run ahead of the wave ends at the first of these shares of the way along, and there its front
// begins; the front ends at the second, which is the crest, and from there on it is the wave's back.
const vec2 FRONT_LIES = vec2(0.14, 0.80);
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
// White water billows: its puffs stand out from its surface by this share of the wave's height, about their usual
// height in the picture.
const float BILLOWS_STAND = 0.95;
const float BILLOWS_USUAL = 0.46;
// And it is thrown up higher here than there: the mass stands between these shares of its height, in towers this many
// metres across that come and go as it runs on (so many a second).
const vec2 TOWERS_STAND = vec2(0.66, 1.42);
const float TOWERS_ACROSS = 4.2;
const float TOWERS_CHANGE = 0.35;
// The front of a wave is so many of its heights long, along its cross-section.
const float FRONT_LENGTH = 3.4;
// How much water lies behind the front, level with a point of it, as a share of the wave's height: the lip is a sheet
// this thick; the wave's body is as thick as its crest at the top, and thicker by BODY_WIDENS for each height below it
// (its back is a long slope).
const float LIP_SHEET = 0.10;
const float CREST_THICK = 0.22;
const float BODY_WIDENS = 2.6;
// The lip's edge frays as it falls: so much at the tip when it is about to land, over this much of the cross-section
// either side of the tip; and only for an eye within the first of these distances (metres) fully, not at all beyond
// the second. (From far off the gaps are smaller than a dot of the screen, and would only glitter.)
const vec2 LIP_TIP_TORN = vec2(0.40, 0.06);
const vec2 TORN_WITHIN = vec2(45.0, 110.0);
// The lip falls unevenly along the crest: by up to half this much of its fall sooner or later, in stretches this many
// metres long.
const float LIP_UNEVEN = 0.26;
const float LIP_UNEVEN_ACROSS = 3.4;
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

// Where a place on the front lies once the wave has stood up, at a stage of its breaking, for a wave so hollow: (ahead
// of the crest, up from the wave's foot), in wave heights. The picture is two wide, a wave that is not hollow on the
// left and a hollow one on the right.
vec2 frontPoint(float partWay, float crestStage, float hollowness) {
  float place = clamp((partWay - FRONT_LIES.x) / (FRONT_LIES.y - FRONT_LIES.x), 0.0, 1.0);
  float across = (place * (SHAPE_PLACES - 1.0) + 0.5) / (2.0 * SHAPE_PLACES);
  float down = (crestStage - SHAPE_FIRST_STAGE) / (SHAPE_LAST_STAGE - SHAPE_FIRST_STAGE);
  vec4 plain = texture2D(uBreakerShapes, vec2(across, down));
  vec4 hollow = texture2D(uBreakerShapes, vec2(across + 0.5, down));
  return mix(plain.xy, hollow.xy, hollowness);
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
  float crestStage = breaking.x
    + LIP_UNEVEN * lipInTheAir * (noise(vec2(th * crestPlace.x / LIP_UNEVEN_ACROSS, 3.1)) - 0.5);
  float plunging = breaking.y;
  float waveHeight = max(breaking.z, 0.1);
  float hollowness = smoothstep(0.8, 1.9, breaking.w);

  // This row on the wave model's own surface.
  float ahead = liesAhead(partWay, waveHeight);
  vec2 atRest = crestPoint - outwards * ahead;
  vec3 sea = waveF(atRest, uTime);
  float seaRisesOutwards = (waveF(atRest + outwards * SLOPE_STEP, uTime).x - sea.x) / SLOPE_STEP;

  // And on the front of a wave that has stood up. How far it is there rather than on the surface: by how far the wave
  // has stood up, and less near its foot, where the front leaves the surface.
  float crestLevel = waveF(crestPoint, uTime).x;
  vec2 onFront = frontPoint(partWay, crestStage, hollowness);
  float stoodUp = standsAsBreaker(crestStage) * plunging;
  float landed = smoothstep(1.0, SHAPE_BURST_FORMED_BY, crestStage);
  // (the towers: none at the crest, where the front meets the wave's back)
  float towerHere = smoothstep(0.30, 0.85, noise(vec2(th * crestPlace.x / TOWERS_ACROSS, uTime * TOWERS_CHANGE)));
  float mayTower = landed * (1.0 - smoothstep(0.62, FRONT_LIES.y, partWay));
  onFront.y *= mix(1.0, mix(TOWERS_STAND.x, TOWERS_STAND.y, towerHere), mayTower);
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
  vec2 alongFront = (frontPoint(partWay + PLACES_APART, crestStage, hollowness)
    - frontPoint(partWay - PLACES_APART, crestStage, hollowness)) * waveHeight;
  vec2 alongSection = mix(alongSea, alongFront, ofFront);
  vec2 outOfSection = vec2(alongSection.y, -alongSection.x) / max(length(alongSection), 1e-4);

  // The billows of white water: on the mass a landed lip throws up, and on the front and the top of all white water.
  float ofMass = ofFront * landed;
  float ofWhiteWater = brokenAt(crestStage) * smoothstep(0.30, 0.55, waveHeight)
    * smoothstep(FRONT_LIES.x, FRONT_LIES.x + 0.10, partWay) * (1.0 - smoothstep(0.80, 0.93, partWay));
  float billowing = max(ofMass, ofWhiteWater);
  // (metres along the crest, and along the cross-section from the crest: down its front, and out over its back)
  float downFront = (FRONT_LIES.y - partWay) / (FRONT_LIES.y - FRONT_LIES.x) * FRONT_LENGTH * waveHeight;
  float alongTheSection = -(partWay < FRONT_LIES.y ? downFront : ahead);
  float puffs = texture2D(uBillows, billowsPlace(th, alongTheSection)).b;
  float outBy = billowing * BILLOWS_STAND * (puffs - BILLOWS_USUAL) * waveHeight;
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
  vStrip = crestPlace.w * isWithinLimit;

  // (The normal is the smooth cross-section's: the shader that lights the billows tilts it by their picture.)
  vec3 facing = vec3(heading.x * outOfSection.x, outOfSection.y, heading.y * outOfSection.x);
  vWaterNormal = isWithinLimit > 0.5 ? facing / max(length(facing), 1e-4) : vec3(0.0, 1.0, 0.0);

  // The torn edge of the lip's tip as it falls. (The top of the white mass is not torn: this mesh is all the sea there
  // is here, so a gap in it shows the reef through the wave. The spray thrown up there gives it its ragged edge.)
  float tipAt = mix(FRONT_LIES.x, FRONT_LIES.y, 0.5 * (SHAPE_UNDERSIDE_ENDS + SHAPE_TIP_ENDS));
  float fromTip = abs(partWay - tipAt);
  float lipFalling = smoothstep(0.25, 1.0, crestStage) * (1.0 - landed);
  float tornTip = LIP_TIP_TORN.x * lipFalling * (1.0 - smoothstep(0.0, LIP_TIP_TORN.y, fromTip));
  float nearEnough = 1.0 - smoothstep(TORN_WITHIN.x, TORN_WITHIN.y, distance(cameraPosition, placed));
  vTornEdge = stoodUp * nearEnough * tornTip;

  // Foam. The lip whitens as it falls, from its tip back towards the crest: its edge breaks up, while by the crest it
  // is a clear sheet until it lands. Once it has landed the white spreads from where it landed: the front of the mass
  // is white at once, its rear and the wave's crest behind it a little later, as the wave falls in.
  float lipFrom = mix(FRONT_LIES.x, FRONT_LIES.y, SHAPE_FACE_ENDS);
  float onLip = step(lipFrom, partWay) * step(partWay, FRONT_LIES.y);
  float outAlongLip = 1.0 - clamp(fromTip / (0.5 * (FRONT_LIES.y - lipFrom)), 0.0, 1.0);
  float lipFall = clamp(crestStage, 0.0, 1.0);
  float lipWhitens = onLip * smoothstep(0.32, 0.92, lipFall * (0.62 + 0.56 * outAlongLip));
  float behindTheTip = clamp((partWay - tipAt) / (FRONT_LIES.y - tipAt), 0.0, 1.0);
  float massWhitens = smoothstep(1.0 + 0.2 * behindTheTip, SHAPE_BURST_FORMED_BY + 0.35 * behindTheTip, crestStage);
  float foam = max(max(lipWhitens, massWhitens) * ofFront, sea.y);
  vWaveState = vec3(foam, sea.z, height);

  float upTheFront = clamp(onFront.y, 0.0, 1.0);
  float upTheSea = partWay < FRONT_LIES.y ? clamp(1.0 - (crestLevel - sea.x) / waveHeight, 0.0, 1.0) : 1.0;
  vWhiteMass = vec3(billowing, alongTheSection, mix(upTheSea, upTheFront, ofFront));

  float bodyBehind = CREST_THICK + BODY_WIDENS * (1.0 - upTheFront);
  float behindFront = waveHeight * mix(bodyBehind, LIP_SHEET, onLip * smoothstep(0.0, 0.3, lipFall));
  vWaterBehind = mix(waterBehindWave(height), behindFront, smoothstep(0.2, 0.9, ofFront));
}
