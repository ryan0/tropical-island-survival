// Coral colour: plain matt colour, mottled, with the sea's tint and the net of light the ripples throw (seatint.glsl,
// as terrain-colour.glsl draws them on the sand). Runs inside three.js's Lambert shader: reef-material.ts puts it in
// place of <color_fragment>, wrapped in braces. It starts from the colour painted on the model (diffuseColor, already
// multiplied by vColor) and leaves the result there for three.js to light, with the sun's light as netOfLight and
// shadowFilledIn say (shaders/sunlight-under-water.ts). Needs uDetail, uCoralSurface, uCameraPosition,
// vSurfacePosition, vSurfaceFacing, vSurfaceKind, uSunDirection, seaTint, netOfLightUnderSea and
// shadowFilledUnderSea from coral-declarations.glsl, and the defines CORAL_SURFACE_SPAN, CORAL_SURFACE_DOTS,
// CORAL_SURFACE_SPACINGS and CORAL_SURFACE_AVERAGES (reef-material.ts).

// ---- Its light ----
// The net of light falls on what looks up. A coral is all knobs and branches, which its model's facing only
// roughly follows: so no part of one is taken to look up less than this.
const float CORAL_FACES_UP_AT_LEAST = 0.3;
// A surface seen edge on is this much as bright as one seen square on.
const float EDGE_ON_DARKER = 0.62;
// Under the sea the light is scattered, and comes from every side: what is turned from the sun is this much
// brighter there than three.js's one lamp and its sky leave it. (A coral with the sun behind it was a black shape;
// in reference-photos/under-water those are half as bright as the rest.)
const float TURNED_AWAY_FILLED = 0.8;
// Coral gets half the water's greying and loss of red that rock gets: its colour is the point of it.
const float CORAL_TINT_STRENGTH = 0.5;

// ---- Its mottling ----
// The detail texture's blotches are read this many times to a metre for the broad mottling (it repeats every
// 2.7 m), and this many for the mottling a hand's breadth across.
const float BROAD_MOTTLE_SCALE = 0.37;
const float HAND_MOTTLE_SCALE = 2.3;
// Pale patches: how high knobs and broad blotches stand together where one comes in, and what it multiplies the
// colour by.
const vec2 BLOTCHES_FROM = vec2(0.66, 0.76);
const vec3 PALE_BLOTCH = vec3(1.22, 1.2, 1.14);

// ---- Its surface, a picture laid on from three sides ----
// How ragged the line is where two sides meet, and how much more a surface must face one side than the next for the
// picture's relief to stand in full.
const float SIDES_MEET_RAGGED = 0.35;
const float SIDES_MEET_OVER = 0.3;
// How much darker a hollow of the surface is, and how much lighter what stands proud, than its shade overall (the
// picture's whole range is 1).
const float SURFACE_RELIEF = 0.62;
// How high what stands proud is over the bottom of a hollow by it (m), and how much of a facet's turn to or from the
// light shows (under water light comes from all round).
const float RELIEF_HEIGHT = 0.0045;
const float RELIEF_LIT = 0.75;
// The sun's and the sky's shares in lighting it.
const float RELIEF_SUN = 0.65;
const float RELIEF_SKY = 0.35;
// Its slope is taken over so many of the picture's own dots, or one of the screen's where that is wider.
const float RELIEF_STEP_DOTS = 1.5;

// ---- A boulder coral's knobs, a hand's breadth across, which its model is too coarse to have ----
// (in the alpha of the same picture)
const float KNOB_HEIGHT = 0.035;
// How much darker than its shade overall the hollows between them are, and how high they stand on the whole.
const float KNOB_HOLLOWS = 0.9;
const float KNOBS_AVERAGE = 0.55;
// They stand from this little to this much of their height, by the broad blotches: all alike, a coral was a golf ball.
const vec2 KNOBS_STAND = vec2(0.6, 1.3);

// ---- What is dead of it ----
// Between its living side and its dead top the one gives way to the other over this much of the way between them,
// along a line this ragged.
const vec2 DEAD_BETWEEN = vec2(0.4, 0.6);
const float DEAD_EDGE_RAGGED = 0.5;
#ifdef READS_REEF_ROCK
// The pavement's picture is read this many times to a metre on it, finer than on the floor, for a lump is small.
const float ROCK_READ = 1.7 / REEF_ROCK_SPAN;
#endif
// How far the rock's cover varies from lump to lump.
const float ROCK_KIND_VARIES = 0.5;
// How high the rock's own knobs stand (m), and over how many metres its slope is taken.
const float ROCK_RELIEF_HEIGHT = 0.03;
const float ROCK_RELIEF_STEP = 0.004;
// The lightness models are painted at, on which the rock's own is laid.
const float ROCK_PAINTED = 0.42;

// Broad mottling: the detail texture's soft blotches read large, laid on from above and shifted by height so
// that steep sides are not streaked. (Read small as well, with its net of fine lines, it smeared every coral
// with the same lace: the coral's own surface, below, is what shows close to now.)
vec2 mottleUv = vec2(vSurfacePosition.x + vSurfacePosition.y * 0.8, vSurfacePosition.z - vSurfacePosition.y * 0.6);
float broadBlotches = texture2D(uDetail, mottleUv * BROAD_MOTTLE_SCALE).b;
// (and read at a hand's breadth, for the lumps and hollows that a coral seen from a few metres up still shows,
// when its own surface has blurred away)
float handBlotches = texture2D(uDetail, mottleUv * HAND_MOTTLE_SCALE).b;
diffuseColor.rgb *= (0.9 + 0.2 * broadBlotches) * (0.84 + 0.32 * handBlotches);

// Close up, the coral's own surface: a brain coral's winding ridges, a boulder coral's fine skin, the warts of
// the branching kinds, as its model says (vSurfaceKind). It is a picture of the real things, laid on from the one of
// three sides that the surface faces most, so that no side of a dome is streaked; it darkens the hollows and lights
// what stands proud, and leaves the coral's shade overall as it was. The picture blurs to nothing with distance by
// itself. (One side, along an uneven line, and not a blend of three: where two sides met, two mazes of a brain
// coral's ridges lay over one another in a blur.)
vec3 stepAcross = dFdx(vSurfacePosition);
vec3 stepUp = dFdy(vSurfacePosition);
vec3 facingOut = normalize(vSurfaceFacing);
// (By the way it is lit and not by the way its triangle faces, which the dots at a triangle's edge get wrong: the
// ridges were broken there by dotted lines.)
vec3 sides = abs(facingOut) + SIDES_MEET_RAGGED * vec3(handBlotches - 0.5, 0.0, broadBlotches - 0.5);
bool fromAbove = sides.y > max(sides.x, sides.z);
bool fromEast = !fromAbove && sides.x > sides.z;
// (and at the line between two sides the relief dies away, so that no knob is cut in half there)
float mostFaced = max(sides.x, max(sides.y, sides.z));
float nextFaced = sides.x + sides.y + sides.z - mostFaced - min(sides.x, min(sides.y, sides.z));
float insideSide = smoothstep(0.0, SIDES_MEET_OVER, mostFaced - nextFaced);
vec2 onSide = fromAbove ? vSurfacePosition.xz : fromEast ? vSurfacePosition.zy : vSurfacePosition.xy;
vec2 sideAcross = fromAbove ? stepAcross.xz : fromEast ? stepAcross.zy : stepAcross.xy;
vec2 sideUp = fromAbove ? stepUp.xz : fromEast ? stepUp.zy : stepUp.xy;
// The way along the surface to the light, the sun's and the sky's: the relief is lit by how much higher or lower
// the surface stands a short step that way. (By how its height changed from dot to dot of the screen, which a
// graphics card knows only for dots by twos, a coral at arm's length was knitted.)
vec3 lightFrom = RELIEF_SUN * uSunDirection + vec3(0.0, RELIEF_SKY, 0.0);
vec3 toLight = lightFrom - facingOut * dot(lightFrom, facingOut);
float lightLeans = length(toLight) + 1e-6;
toLight /= lightLeans;
vec2 sideToLight = fromAbove ? toLight.xz : fromEast ? toLight.zy : toLight.xy;
float dotWide = max(length(stepAcross), length(stepUp));
// (The branchlets of a table are four times as far apart as the picture's warts: a surface that is warty twice over
// is a table's, and has the picture read four times as large.)
float readLarger = 1.0 + 3.0 * step(1.5, vSurfaceKind.z);
vec3 surfaceKind = clamp(vSurfaceKind, 0.0, 1.0);
float surfaceSpan = CORAL_SURFACE_SPAN * readLarger;
float toLightBy = max(RELIEF_STEP_DOTS * surfaceSpan / CORAL_SURFACE_DOTS, dotWide);
vec4 surface = textureGrad(uCoralSurface, onSide / surfaceSpan, sideAcross / surfaceSpan, sideUp / surfaceSpan);
vec4 surfaceNearerLight = textureGrad(uCoralSurface, (onSide + sideToLight * toLightBy) / surfaceSpan,
  sideAcross / surfaceSpan, sideUp / surfaceSpan);
float standsProud = dot(surface.rgb, surfaceKind) - dot(CORAL_SURFACE_AVERAGES, surfaceKind);
diffuseColor.rgb *= 1.0 + SURFACE_RELIEF * standsProud;
// (and pale patches, where it is growing, on any kind: the tops of its knobs, and only where the broad blotches
// allow, so that the picture's repeat does not show on a big coral)
float knobs = mix(KNOBS_AVERAGE, surface.a, insideSide);
// (the kinds whose model has no knobs of its own say so by a second share of skin)
float knobsStand = clamp(vSurfaceKind.y - 1.0, 0.0, 1.0) * mix(KNOBS_STAND.x, KNOBS_STAND.y, smoothstep(0.3, 0.7, broadBlotches));
float hasSurface = min(surfaceKind.x + surfaceKind.y + surfaceKind.z, 1.0);
float palePatch = smoothstep(BLOTCHES_FROM.x, BLOTCHES_FROM.y, 0.55 * surface.a + 0.45 * broadBlotches);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * PALE_BLOTCH, palePatch * hasSurface);

// What is dead of it is old reef rock, as the pavement round it is, and has the pavement's picture: turf, crusts and
// pits. (Plain, a lump of rubble was brown clay on the richest floor there is.) It is laid on from the same side, with
// its slopes across the dot given, so that living coral need not read it.
float rockFalls = 0.0;
#ifdef READS_REEF_ROCK
// (its model says what is dead by a share of the first pattern below nothing; the line is ragged only half way between)
float dead = clamp(-vSurfaceKind.x, 0.0, 1.0);
float isDead = smoothstep(DEAD_BETWEEN.x, DEAD_BETWEEN.y,
  dead + DEAD_EDGE_RAGGED * (handBlotches - 0.5) * 4.0 * dead * (1.0 - dead));
if (isDead > 0.0) {
  vec4 bed = textureGrad(uGroundTiles, vec3(onSide * ROCK_READ, REEF_ROCK_LAYER), sideAcross * ROCK_READ, sideUp * ROCK_READ);
  float rockStep = max(ROCK_RELIEF_STEP, dotWide);
  float bedNearerLight = textureGrad(uGroundTiles, vec3((onSide + sideToLight * rockStep) * ROCK_READ, REEF_ROCK_LAYER),
    sideAcross * ROCK_READ, sideUp * ROCK_READ).a;
  float kind = bed.g + ROCK_KIND_VARIES * (broadBlotches - 0.5);
  // (as light as its model is painted there: dark in its creases and at its foot)
  float painted = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / ROCK_PAINTED;
  diffuseColor.rgb = mix(diffuseColor.rgb, reefRock(kind, broadBlotches, bed.r) * clamp(painted, 0.4, 1.4), isDead);
  rockFalls = isDead * (bed.a - bedNearerLight) * ROCK_RELIEF_HEIGHT / rockStep;
}
#endif

// How the relief stands to the light: by the slope of its skin, of its knobs and of what is dead, down from the
// light. (A coral lit smooth, with its warts painted on, is a rubber toy.)
// (Each pattern's slope is let go as it grows too fine for the screen's dots, or a coral a few metres off sparkles.)
vec3 patternsTold = 1.0 - smoothstep(vec3(0.2), vec3(0.5), dotWide / (CORAL_SURFACE_SPACINGS * readLarger));
float skinFalls = insideSide * (dot((surface.rgb - surfaceNearerLight.rgb) * patternsTold, surfaceKind) * RELIEF_HEIGHT * readLarger
  + (surface.a - surfaceNearerLight.a) * KNOB_HEIGHT * knobsStand) / toLightBy;
diffuseColor.rgb *= 1.0 + KNOB_HOLLOWS * (knobs - KNOBS_AVERAGE) * knobsStand;
float falls = skinFalls + rockFalls;
float facetLit = lightLeans * falls / sqrt(1.0 + falls * falls);
diffuseColor.rgb *= clamp(1.0 + RELIEF_LIT * facetLit, 0.45, 1.6);
// (what stands close on a plate is lit as the plate is, as its model says: reef-material.ts has its share of the sun)
vec3 litFacing = normalize(mix(facingOut, vec3(0.0, 1.0, 0.0), clamp(-vSurfaceKind.y, 0.0, 1.0)));
float turnedAway = smoothstep(0.25, -0.55, dot(litFacing, uSunDirection));
diffuseColor.rgb *= 1.0 + TURNED_AWAY_FILLED * turnedAway * smoothstep(0.0, 1.0, depthUnderSeaTint(vSurfacePosition));
// What is round shows round: a surface seen edge on is darker than one seen square on, as a coral's fuzz of
// polyps makes it. (Under water the light comes from all round, and without this a branch was a flat plank
// and a mound a flat disc.)
float seenSquareOn = abs(dot(litFacing, normalize(uCameraPosition - vSurfacePosition)));
diffuseColor.rgb *= mix(EDGE_ON_DARKER, 1.0, seenSquareOn);

// The sea's tint and its net of light
diffuseColor.rgb = seaTint(diffuseColor.rgb, vSurfacePosition, CORAL_TINT_STRENGTH);
netOfLight = netOfLightUnderSea(vSurfacePosition, max(litFacing.y, CORAL_FACES_UP_AT_LEAST));
shadowFilledIn = shadowFilledUnderSea(vSurfacePosition);
outOfShadow = getShadowMask();
sunPastBody = sunPastOwnBody(vSurfacePosition);
