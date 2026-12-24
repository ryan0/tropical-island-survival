// Coral colour: plain matt colour, mottled, with the sea's tint and the net of light the ripples throw (seatint.glsl,
// as terrain-colour.glsl draws them on the sand). Runs inside three.js's Lambert shader: reef-material.ts puts it in
// place of <color_fragment>, wrapped in braces. It starts from the colour painted on the model (diffuseColor, already
// multiplied by vColor) and leaves the result there for three.js to light, with the sun's light as netOfLight and
// shadowFilledIn say (shaders/sunlight-under-water.ts). Needs uDetail, uCoralSurface, uCameraPosition,
// vSurfacePosition, vSurfaceFacing, vSurfaceKind, uSunDirection, seaTint, netOfLightUnderSea and
// shadowFilledUnderSea from coral-declarations.glsl, and the defines CORAL_SURFACE_SPAN, CORAL_SURFACE_DOTS and
// CORAL_SURFACE_AVERAGES (reef-material.ts).

// The net of light falls on what looks up. A coral is all knobs and branches, which its model's facing only
// roughly follows: so no part of one is taken to look up less than this.
const float CORAL_FACES_UP_AT_LEAST = 0.3;
// A surface seen edge on is this much as bright as one seen square on.
const float EDGE_ON_DARKER = 0.62;
// The detail texture's blotches are read this many times to a metre for the broad mottling (it repeats every
// 2.7 m), and this many for the mottling a hand's breadth across.
const float BROAD_MOTTLE_SCALE = 0.37;
const float HAND_MOTTLE_SCALE = 2.3;
// Coral gets half the water's greying and loss of red that rock gets: its colour is the point of it.
const float CORAL_TINT_STRENGTH = 0.5;
// How much darker a hollow of the coral's surface is, and how much lighter what stands proud, than its shade
// overall (the picture's whole range is 1).
const float SURFACE_RELIEF = 0.62;
// The surface's relief is lit, too: this many metres from the bottom of a hollow to the top of what stands proud
// by it, and how much of a facet's turn to or from the light shows (under water light comes from all round).
const float RELIEF_HEIGHT = 0.0045;
const float RELIEF_LIT = 0.75;
// And a boulder coral's knobs, a hand's breadth across, which its model is too coarse to have: how high they
// stand (m), and how much darker than its shade overall the hollows between them are.
const float KNOB_HEIGHT = 0.035;
const float KNOB_HOLLOWS = 0.9;
const float KNOBS_AVERAGE = 0.55;
// They stand from this little to this much of that, by the broad blotches: all alike, a coral was a golf ball.
const vec2 KNOBS_STAND = vec2(0.6, 1.3);
// (they are in the alpha of the coral's own picture, which is laid on from three sides and streaks none)
// Between a coral's living side and its dead top the one gives way to the other over this much of the way between
// them, along a line this ragged.
const vec2 DEAD_BETWEEN = vec2(0.4, 0.6);
const float DEAD_EDGE_RAGGED = 0.5;
// The pavement's picture is read this many times to a metre on it, finer than on the floor, for a lump is small; how
// far its cover varies from lump to lump; how ragged the line is where two sides of it meet; how high its knobs stand
// (m); and the lightness models are painted at, on which its own is laid.
#ifdef READS_REEF_ROCK
const float ROCK_READ = 1.7 / REEF_ROCK_SPAN;
#endif
const float ROCK_KIND_VARIES = 0.5;
const float SIDES_MEET_RAGGED = 0.35;
const float ROCK_RELIEF_HEIGHT = 0.03;
const float ROCK_PAINTED = 0.42;
// Under the sea the light is scattered, and comes from every side: what is turned from the sun is this much
// brighter there than three.js's one lamp and its sky leave it. (A coral with the sun behind it was a black shape;
// in reference-photos/under-water those are half as bright as the rest.)
const float TURNED_AWAY_FILLED = 0.8;
// Pale patches: how high knobs and broad blotches stand together where one comes in, and what it multiplies the
// colour by.
const vec2 BLOTCHES_FROM = vec2(0.66, 0.76);
const vec3 PALE_BLOTCH = vec3(1.22, 1.2, 1.14);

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
// the branching kinds, as its model says (vSurfaceKind). It is a picture of the real things, laid on from three
// sides by which way the surface faces, so that no side of a dome is streaked; it darkens the hollows and
// lights what stands proud, and leaves the coral's shade overall as it was. The picture blurs to nothing with
// distance by itself. (The three reads are made whatever the coral, and not skipped by a branch: a mipmapped
// texture read inside one goes wrong on some phones, docs/DEVICE_NOTES.md.)
// (The side a surface faces most squarely is taken nearly alone: blended evenly, where two sides meet two
// mazes of a brain coral's ridges lay over one another in a blur.)
vec3 facing = vSurfaceFacing * vSurfaceFacing;
facing *= facing * facing;
facing /= facing.x + facing.y + facing.z + 1e-6;
// (The branchlets of a table are four times as far apart as the picture's warts: a surface that is warty twice over
// is a table's, and has the picture read four times as large.)
float isTable = step(1.5, vSurfaceKind.z);
vec3 surfaceKind = clamp(vSurfaceKind, 0.0, 1.0);
vec3 onSurface = vSurfacePosition / (CORAL_SURFACE_SPAN * (1.0 + 3.0 * isTable));
vec4 surface = texture2D(uCoralSurface, onSurface.zy) * facing.x
  + texture2D(uCoralSurface, onSurface.xz) * facing.y
  + texture2D(uCoralSurface, onSurface.xy) * facing.z;
float standsProud = dot(surface.rgb, surfaceKind) - dot(CORAL_SURFACE_AVERAGES, surfaceKind);
diffuseColor.rgb *= 1.0 + SURFACE_RELIEF * standsProud;
// (and pale patches, where it is growing, on any kind: the tops of its knobs, and only where the broad blotches
// allow, so that the picture's repeat does not show on a big coral)
float knobs = surface.a;
// (the kinds whose model has no knobs of its own say so by a second share of skin)
float knobsStand = clamp(vSurfaceKind.y - 1.0, 0.0, 1.0) * mix(KNOBS_STAND.x, KNOBS_STAND.y, smoothstep(0.3, 0.7, broadBlotches));
float hasSurface = min(surfaceKind.x + surfaceKind.y + surfaceKind.z, 1.0);
float palePatch = smoothstep(BLOTCHES_FROM.x, BLOTCHES_FROM.y, 0.55 * surface.a + 0.45 * broadBlotches);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * PALE_BLOTCH, palePatch * hasSurface);

// What is dead of it is old reef rock, as the pavement round it is, and has the pavement's picture: turf, crusts and
// pits. (Plain, a lump of rubble was brown clay on the richest floor there is.) It is laid on from the one side it
// faces most, a little unevenly, so that where two sides meet is a ragged line; with its slopes across the dot given,
// for a dot at that line knows nothing of its neighbour's side, and so that living coral need not read it.
float rockStands = 0.0;
#ifdef READS_REEF_ROCK
// (its model says what is dead by a share of the first pattern below nothing; the line is ragged only half way between)
float dead = clamp(-vSurfaceKind.x, 0.0, 1.0);
float isDead = smoothstep(DEAD_BETWEEN.x, DEAD_BETWEEN.y,
  dead + DEAD_EDGE_RAGGED * (handBlotches - 0.5) * 4.0 * dead * (1.0 - dead));
vec3 acrossDot = dFdx(vSurfacePosition);
vec3 upDot = dFdy(vSurfacePosition);
if (isDead > 0.0) {
  vec3 sides = abs(vSurfaceFacing) + SIDES_MEET_RAGGED * (vec3(handBlotches, knobs, broadBlotches) - 0.5);
  bool fromAbove = sides.y > max(sides.x, sides.z);
  bool fromEast = !fromAbove && sides.x > sides.z;
  vec2 onRock = fromAbove ? vSurfacePosition.xz : fromEast ? vSurfacePosition.zy : vSurfacePosition.xy;
  vec2 rockAcross = fromAbove ? acrossDot.xz : fromEast ? acrossDot.zy : acrossDot.xy;
  vec2 rockUp = fromAbove ? upDot.xz : fromEast ? upDot.zy : upDot.xy;
  vec4 bed = textureGrad(uGroundTiles, vec3(onRock * ROCK_READ, REEF_ROCK_LAYER), rockAcross * ROCK_READ, rockUp * ROCK_READ);
  float kind = bed.g + ROCK_KIND_VARIES * (broadBlotches - 0.5);
  // (as light as its model is painted there: dark in its creases and at its foot)
  float painted = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / ROCK_PAINTED;
  diffuseColor.rgb = mix(diffuseColor.rgb, reefRock(kind, broadBlotches, bed.r) * clamp(painted, 0.4, 1.4), isDead);
  rockStands = isDead * bed.a;
}
#endif

// What is round shows round: a surface seen edge on is darker than one seen square on, as a coral's fuzz of
// polyps makes it. (Under water the light comes from all round, and without this a branch was a flat plank
// and a mound a flat disc.)
vec3 facingOut = normalize(vSurfaceFacing);
// (Which way the relief tips each facet of the skin, from how its height changes from dot to dot: a coral lit
// smooth, with its warts painted on, is a rubber toy. By the sun, and by the sky for what looks up.)
vec3 stepAcross = dFdx(vSurfacePosition);
vec3 stepUp = dFdy(vSurfacePosition);
vec3 alongA = cross(stepUp, facingOut);
vec3 alongB = cross(facingOut, stepAcross);
float stepsArea = dot(stepAcross, alongA);
// (Nearer than the picture's own dots can be told apart, its height goes up by steps of those dots: there the
// relief is let go, or a coral at a hand's breadth is knitted.)
float dotsApart = length(stepAcross) * CORAL_SURFACE_DOTS / (CORAL_SURFACE_SPAN * (1.0 + 3.0 * isTable));
vec2 rises = vec2(dFdx(standsProud), dFdy(standsProud)) * RELIEF_HEIGHT * (1.0 + 3.0 * isTable)
  * smoothstep(0.35, 1.0, dotsApart)
  + vec2(dFdx(knobs), dFdy(knobs)) * KNOB_HEIGHT * knobsStand
  + vec2(dFdx(rockStands), dFdy(rockStands)) * ROCK_RELIEF_HEIGHT;
diffuseColor.rgb *= 1.0 + KNOB_HOLLOWS * (knobs - KNOBS_AVERAGE) * knobsStand;
vec3 facetFacing = normalize(abs(stepsArea) * facingOut
  - (stepsArea < 0.0 ? -1.0 : 1.0) * (rises.x * alongA + rises.y * alongB) + facingOut * 1e-9);
float facetLit = dot(facetFacing - facingOut, 0.65 * uSunDirection + vec3(0.0, 0.35, 0.0));
diffuseColor.rgb *= clamp(1.0 + RELIEF_LIT * facetLit, 0.45, 1.6);
float turnedAway = smoothstep(0.25, -0.55, dot(facingOut, uSunDirection));
diffuseColor.rgb *= 1.0 + TURNED_AWAY_FILLED * turnedAway * smoothstep(0.0, 1.0, depthUnderSeaTint(vSurfacePosition));
float seenSquareOn = abs(dot(facingOut, normalize(uCameraPosition - vSurfacePosition)));
diffuseColor.rgb *= mix(EDGE_ON_DARKER, 1.0, seenSquareOn);

// The sea's tint and its net of light
diffuseColor.rgb = seaTint(diffuseColor.rgb, vSurfacePosition, CORAL_TINT_STRENGTH);
netOfLight = netOfLightUnderSea(vSurfacePosition, max(facingOut.y, CORAL_FACES_UP_AT_LEAST));
shadowFilledIn = shadowFilledUnderSea(vSurfacePosition);
outOfShadow = getShadowMask();
sunPastBody = sunPastOwnBody(vSurfacePosition);
