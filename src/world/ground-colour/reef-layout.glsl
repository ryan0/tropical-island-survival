// Where a reef's floor is sand, rubble and rock, which is what makes a lagoon look like one from above: pale sand, dark
// patches of reef. In the lagoon the rock stands in patches; on the ocean's reef it covers the high ground (the gardens'
// mounds, the crest, the fore reef's spurs) and sand lies in the pools, the grooves and the channel. Each is worked out
// here as an amount, from the floor's shape, the reef's pictures and the ground's broad patterns; the parts after this
// one lay pictures of the real things by those amounts, as they are laid on land.
//
// Goes by point-shown.glsl. Sets hard (0 where the floor is sand, to 1 where it is all rock); nearReef; crusted;
// rubbleBanks; reefHere and reefUv (the reef's map); coralPattern and stretch (broad patterns of the noise).

// A reef's edge, in the lagoon's broad pattern: rock comes in between these two values of it; and its skirt, where rubble
// lies and nothing burrows, reaches this much of the pattern further out.
const vec2 REEF_EDGE = vec2(0.5, 0.66);
const float REEFS_SKIRT = 0.16;
// How far astray the reef's outline is read, by broad stretches and by clumps (m).
const vec2 REEF_STRAYS = vec2(12.0, 6.0);
// A patch reef in the lagoon begins between these depths (m) off the beach of an islet that stands on it; and how far that
// wanders, in metres of depth, from one stretch of the islet's shore to the next.
const vec2 CLEAR_OF_ISLETS_BEACH = vec2(0.9, 2.2);
const float ISLETS_REEF_WANDERS = 3.6;
// How much of the floor is rock where the pavement shows through the sand of the ocean reef's shallows.
const float PAVEMENT_SHOWS = 0.42;
// The old reef round a coral head begins where the water is this deep, and is all there by the second depth (m).
const vec2 OLD_REEF_BELOW = vec2(0.45, 1.3);
// Sand lies on ground more nearly level than the second number, and none on ground less level than the first (the upward
// part of the ground's normal, from the reef's cover picture: 0.87 is a slope of 30 degrees, 0.71 of 45): anywhere, and on
// the ocean reef's seaward slope, which is reef rock unless it is a terrace.
const vec2 SAND_LIES_ON_SLOPES = vec2(0.74, 0.9);
const vec2 SAND_LIES_ON_FORE_REEF = vec2(0.93, 0.985);
// The rock coral brings with it where it grows out over sand: from this much cover to this much, and how much of the
// floor is then rock.
const vec3 CORALS_ROCK = vec3(0.3, 0.6, 0.8);
// A groove's sand is choked where the pattern is over the first of these, wholly at the second.
const vec2 GROOVES_CHOKED = vec2(0.5, 0.66);

float onTheReef = step(0.0, metresOffshore);
float coralPattern = groundFbm(xz * 0.17 + 31.0) + 0.30 * (groundFbm(xz * 0.95 + 7.0) - 0.5);
// (One stretch of floor differs from the next, over tens of metres. This and the other broad patterns below are single
// readings of the noise: the pictures laid by them bring ragged edges of their own.)
float stretch = groundNoise(xz * 0.047 + 91.0);

// (The reef's cover here, from its picture: how much is high ground, how much bare pavement, how much of a ridge the crest
// is; and how nearly level the ground is.)
vec4 reefCover = texture2D(uReefCover, xz / REEF_COVER_SPAN + 0.5);
// (And as it is a few steps away, now this way and now that: where either is rock there is rock, so that a reef runs out
// over the sand in tongues and crumbles into single knobs. By the ground's own shape alone each mound of the gardens was a
// smooth oval cut out of paper.)
vec2 reefStrays = REEF_STRAYS.x * (vec2(groundNoise(xz * 0.31 + 61.0), groundNoise(xz.yx * 0.31 + 83.0)) - 0.5)
  + REEF_STRAYS.y * (vec2(groundNoise(xz * 1.3 + 19.0), groundNoise(xz.yx * 1.3 + 47.0)) - 0.5);
vec4 reefAstray = texture2D(uReefCover, (xz + reefStrays) / REEF_COVER_SPAN + 0.5);
reefCover.r = max(reefCover.r, reefAstray.r);
reefCover.a = min(reefCover.a, reefAstray.a);
float hard = 0.0;
float nearReef = 0.0;     // 0 far from rock, to 1 at its edge and on it: rubble gathers there, and nothing burrows
float crusted = 0.0;      // how much of the rock is the pounded crest's: paler, and pink with crust
float rubbleBanks = 0.0;  // the banks of rubble that storms leave behind the crest
float onForeReef = 0.0;   // 0 inside the ocean reef's crest, to 1 on its seaward slope
// (The ocean's reef however shallow it lies: where its flat rose to within a foot of the surface, whole triangles of it
// were plain sand with straight edges.)
if (waterDepth > 0.3 || metresOffshore > REEF_BEGINS) {
  float inLagoonDepths = smoothstep(0.6, 1.7, waterDepth) * (1.0 - smoothstep(5.5, 7.9, waterDepth));
  float lagoonReef = smoothstep(REEF_EDGE.x, REEF_EDGE.y, coralPattern) * inLagoonDepths;
  float nearLagoonReef = smoothstep(REEF_EDGE.x - REEFS_SKIRT, REEF_EDGE.x + 0.04, coralPattern) * inLagoonDepths;
  // (and rock covers the tops of the lagoon's patch reefs, which stand up out of its basin: shallow ground well out from
  // the shore, its edge broken up by the pattern)
  float outInLagoon = -(metresOffshore + landWidth);
  float patchReefDepth = waterDepth + 1.2 * (coralPattern - 0.5);
  float farOut = smoothstep(26.0, 40.0, outInLagoon);
  // (Not in the shallows of the islet that stands there: its beach runs down into sand, and the reef begins further out,
  // sooner here and later there and in stretches not at all, so that it is no dark ring round the islet at one depth.)
  float beginsDeeper = min(ISLETS_REEF_WANDERS * (groundNoise(xz * 0.13 + 71.0) - 0.5), 0.3);
  float clearOfBeach = smoothstep(CLEAR_OF_ISLETS_BEACH.x, CLEAR_OF_ISLETS_BEACH.y, waterDepth + beginsDeeper)
    * farOut;
  lagoonReef = max(lagoonReef, (1.0 - smoothstep(1.5, 2.9, patchReefDepth)) * clearOfBeach);
  nearLagoonReef = max(nearLagoonReef, (1.0 - smoothstep(2.4, 4.2, patchReefDepth)) * clearOfBeach);
  // (What follows down to the crest's rock is the ocean reef's alone: in the lagoon it all comes to nothing, and is not
  // worked out.)
  float oceanReef = 0.0;
  float nearOceanReef = 0.0;
  if (onTheReef > 0.5) {
    float beyondBeachShallows = max(metresOffshore - REEF_BEGINS, 0.0);
    float alongTheReef = clamp(metresOffshore, 0.0, REEF_BEGINS) + beyondBeachShallows / shoreRound.g;
    // (the pattern breaks up the edges of the high ground, so that no patch has the outline of its mound)
    float ragged = 0.55 * (coralPattern - 0.5) + 0.3 * (groundNoise(xz * 1.3 + 4.0) - 0.5);
    float highGround = reefCover.r + ragged;
    float onHighGround = smoothstep(0.34, 0.66, highGround);
    float scatteredHeads = 0.7 * smoothstep(0.66, 0.78, coralPattern) * smoothstep(REEF_BEGINS, GARDENS_BEGIN, alongTheReef);
    // (none in the last of the shallows, where the swash runs, and it thins out down the drop-off)
    float inReefDepths = smoothstep(0.3, 0.9, waterDepth) * (1.0 - smoothstep(14.0, 22.0, waterDepth));
    oceanReef = max(onHighGround, scatteredHeads) * inReefDepths;
    nearOceanReef = smoothstep(0.34 - REEFS_SKIRT, 0.4, highGround) * inReefDepths;
    // The crest is pounded by the white water: less grows there than pale rock, crusted pink in places. Where it is a
    // ridge, the pink alga that built it covers most of it; and the flat behind a high ridge is the same rock, bare.
    // (Both show however shallow they lie, where coral would not.)
    float onCrest = smoothstep(CREST_BEGINS - 8.0, CREST_BEGINS + 4.0, alongTheReef)
      * (1.0 - smoothstep(FORE_REEF_BEGINS - 2.0, FORE_REEF_BEGINS + 14.0, alongTheReef));
    float ridgeHere = reefCover.b;
    float bareFlat = reefCover.g * smoothstep(-0.3, 0.05, ragged);
    oceanReef = max(oceanReef, max(onCrest * ridgeHere * onHighGround, bareFlat));
    crusted = max((0.65 + 0.3 * ridgeHere) * onCrest, 0.85 * bareFlat);
    // (The shallows inside the gardens are pavement under a veneer of sand, and in stretches the veneer is worn through:
    // knobs of rock stand out of the sand there, with rubble round them.)
    float wornThrough = groundNoise(xz * 0.071 + 53.0) + 0.5 * (coralPattern - 0.5);
    float inTheShallows = smoothstep(REEF_BEGINS, REEF_BEGINS + 14.0, alongTheReef)
      * (1.0 - smoothstep(GARDENS_BEGIN - 6.0, GARDENS_BEGIN + 10.0, alongTheReef)) * inReefDepths;
    oceanReef = max(oceanReef, PAVEMENT_SHOWS * inTheShallows * smoothstep(0.52, 0.74, wornThrough));
    nearOceanReef = max(nearOceanReef, inTheShallows * smoothstep(0.46, 0.58, wornThrough));
    onForeReef = smoothstep(FORE_REEF_BEGINS - 6.0, FORE_REEF_BEGINS + 14.0, alongTheReef);
    // (and behind the crest storms leave banks of what they break off it)
    rubbleBanks = smoothstep(GARDENS_BEGIN, CREST_BEGINS - 6.0, alongTheReef) * (1.0 - onCrest)
      * smoothstep(0.5, 0.68, groundNoise(xz * 0.11 + 23.0));
  }
  hard = mix(lagoonReef, oceanReef, onTheReef);
  nearReef = mix(nearLagoonReef, nearOceanReef, onTheReef);
}

// Round the coral heads (the green of the reef's map, reef-map.ts) the floor is not sand but old reef, solid at a head's
// foot and breaking up into the sand further out. (none beyond the edge of the map)
vec2 reefUv = xz / REEF_MAP_SPAN + 0.5;
vec4 reefHere = texture2D(uReefMap, reefUv) * step(abs(reefUv.x - 0.5), 0.49) * step(abs(reefUv.y - 0.5), 0.49);
// (its edge is as crumbled as the reef's: astray, but for the head's own foot, which stands in it)
float apron = max(texture2D(uReefMap, reefUv + reefStrays / REEF_MAP_SPAN).g, smoothstep(0.7, 1.0, reefHere.g));
if (apron > 0.01) {
  float apronEdge = apron + (groundFbm(xz * 0.9 + 5.0) - 0.5) * 0.8;
  // (None in the shallows by a beach, where the swash keeps the sand moving: a head that stands near the shore had its old
  // reef drawn right up to the waterline, where it stopped in a straight line. It comes in with the depth, sooner here
  // and later there, so that its edge is no line of equal depth either.)
  float deepEnough = smoothstep(OLD_REEF_BELOW.x, OLD_REEF_BELOW.y, waterDepth + (apronEdge - 0.5) * 0.6);
  hard = max(hard, smoothstep(0.30, 0.66, apronEdge) * deepEnough);
  nearReef = max(nearReef, smoothstep(0.30 - REEFS_SKIRT, 0.36, apronEdge) * deepEnough);
}

// Sand does not lie on a steep slope: the walls of the reef's grooves and pools, the flanks of a patch reef and the face
// of the drop-off are bare reef, at any depth, with the sand on the ledges and at the foot. Loose sand rests at some 30
// degrees; and the fore reef's long slope is reef rock wherever it is not nearly level, as a real one is, with sand only
// on its terraces and in its grooves. (The pattern moves the limit a little, so that it is no contour of the slope.)
vec2 sandLiesTo = mix(SAND_LIES_ON_SLOPES, SAND_LIES_ON_FORE_REEF, onForeReef);
float tooSteepForSand = 1.0 - smoothstep(sandLiesTo.x, sandLiesTo.y, reefCover.a + 0.08 * (coralPattern - 0.5));
hard = max(hard, tooSteepForSand * smoothstep(0.3, 0.9, waterDepth));

// Where coral grows there is rock for it to grow on: it runs out over the edges of the high ground (the map's blue says how
// much of the floor it covers, coral-cover.ts), so that a sand groove's edge is no straight line. (And on the outer slope
// the grooves' sand is choked in places by what has slid down into it, blocks and rubble with coral on them: between those
// stretches it lies open, wider and narrower.)
float coralEdge = (reefHere.b + 0.35 * (coralPattern - 0.5))
  * max(1.0 - onTheReef, smoothstep(0.02, 0.3, reefCover.r));
float choked = groundNoise(xz * 0.115 + 37.0) + 0.55 * (groundNoise(xz * 0.41 + 8.0) - 0.5);
float coralsRock = max(smoothstep(CORALS_ROCK.x, CORALS_ROCK.y, coralEdge),
  onForeReef * smoothstep(GROOVES_CHOKED.x, GROOVES_CHOKED.y, choked + 0.3 * reefCover.r));
hard = max(hard, CORALS_ROCK.z * coralsRock);
nearReef = max(nearReef, coralsRock);
