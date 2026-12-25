// The waves' foam: where it is, as the lace it is drawn in, or whole. (foam-shaded.glsl has its colour.)
//
// Goes by lying-foam.glsl, ripples.glsl, wave-face.glsl, lip.glsl and white-water.glsl. Changes colour and opacity.

// The waves' foam is worked out only where there is this much of it, 0 to 1: at the water's very edge, elsewhere near the
// eye, and from far off, where thin foam is a veil. (Near, less than the second shows nowhere: no thread of the lace stands
// so high as its threshold. At the edge a line of foam begins at the first.)
const vec3 LEAST_FOAM_SEEN = vec3(0.06, 0.12, 0.003);
// The water's edge, which has that line, is water this shallow, in metres.
const float WATERS_EDGE_UNDER = 0.06;
// The net is seen as threads from this near and as a veil from this far (metres); and its threads grow soft with
// distance, this much as fast as the small lace does. (As a veil from nearer, the foam was pale blobs from above.)
const vec2 LACE_SEEN_FROM = vec2(60.0, 220.0);
const float LACE_SOFTENS = 0.3;
// The broad net's threads run where its pattern is above the first of these, and are whole at the second.
const vec2 BROAD_LACE_THREADS = vec2(0.30, 0.95);
// They are this thin in places, as a share of their full strength; the small net is strung across them by so much, and gives
// way to them by so much where their meshes stand open.
const float THREADS_THIN_TO = 0.62;
const float STRUNG_ACROSS = 0.75;
const float SMALL_LACE_GIVES_WAY = 0.85;
// Foam lying on the sea is this thin in the thinnest stretches of it, as a share of the thickest; but not what a wave has
// just left, which is thicker than this and white all through.
const float FOAM_THINS_TO = 0.80;
const float LYING_FOAM_AT_MOST = 0.53;
const vec2 FOAM_IS_FRESH = vec2(0.62, 0.85);
// How much of the white mass there must be before it counts as one, for its lace and for how thick its foam may be. (By any
// trace of it, the mass's thin tail closed the holes of the lace behind the crest, and there lay a flat grey film.)
const vec2 MASS_IS_WHOLE = vec2(0.40, 0.95);
// The water's sheet on the sand is water shallower than the first of these depths, and not at all by the second: there foam
// is lace for longer (laceThresholdOnSand).
const vec2 SHEET_ON_SAND_UNDER = vec2(0.2, 0.6);
// The scallops of the foam's edge towards the beach: how many of the pattern's cells to a metre (SCALLOPS_REACH has how far
// they go).
const float SCALLOPS_A_METRE = 0.6;
// Foam on steep water: how many times the detail texture goes round the atoll for it (about three metres of the
// shore to one round of the texture), and how many metres a second it runs down.
const float STEEP_FOAM_ROUND = 628.0 / FULL_TURN;
const float STEEP_FOAM_FALLS = 1.4;
// Foam counts as piled up, as on steep water, where it stands so many metres over the still sea.
const vec2 PILED_FROM = vec2(0.5, 1.4);

float foam = 0.0;
float foamRoundRocks = 0.0;
// (None of it is worked out where none could show, which is most of the sea: by all that waveFoam has gathered by now,
// the white water's with it. The wind's is drawn already.)
bool wavesMayFoam = false;
#ifdef WATER_STANDS_STEEP
foamRoundRocks = foamRoundObstacles(xz);
float leastSeen = mix(waterDepth < WATERS_EDGE_UNDER ? LEAST_FOAM_SEEN.x : LEAST_FOAM_SEEN.y, LEAST_FOAM_SEEN.z,
  smoothstep(LACE_SEEN_FROM.x, LACE_SEEN_FROM.x + 60.0, cameraDistance));
wavesMayFoam = foamRoundRocks > 0.0 || waveFoam > leastSeen || isLip;
#endif
#ifndef WATER_WITHOUT_FOAM
#ifdef WATER_STANDS_STEEP
vec2 foamStepX = dFdx(laceFrom);
vec2 foamStepY = dFdy(laceFrom);
vec2 roundShoreSteps = vec2(dFdx(directionFromCentre), dFdy(directionFromCentre));
vec2 fromBeachSteps = vec2(dFdx(metresOffBeach), dFdy(metresOffBeach));
vec2 upWaterSteps = vec2(dFdx(overSeaLevel), dFdy(overSeaLevel));
#endif
if (wavesMayFoam) {
  // Foam lies on the water and goes with it, slowly, while the ripples run through under it: so its lace and its
  // bubbles have readings of their own that only drift, one as fine as the small ripples and one finer, 1.3 m across.
  vec4 foamSmall = vec4(0.5);
  vec4 foamFine = vec4(0.5);
  vec4 laceBends = vec4(0.5);
  vec4 foamBroad = vec4(0.5);
  float shoreStreak = 0.5;
  vec4 steepFoam = vec4(0.5);
  #ifdef WATER_STANDS_STEEP
  foamSmall = smallLaceAt(laceFrom, foamStepX, foamStepY);
  foamFine = fineLaceAt(laceFrom, foamStepX, foamStepY);
  foamBroad = broadLaceAt(laceFrom, foamStepX, foamStepY, laceBends);
  // Streaks that run the way the waves travel, laid out along the shore and stretched 3.6 times across it: foam drawn out
  // behind white water.
  vec4 shoreStreaks = detailAt(vec2(directionFromCentre * 25.4648, metresOffBeach * 0.035 - uTime * 0.004),
    vec2(roundShoreSteps.x * 25.4648, fromBeachSteps.x * 0.035), vec2(roundShoreSteps.y * 25.4648, fromBeachSteps.y * 0.035));
  shoreStreak = mix(0.5, shoreStreaks.a * 0.6 + shoreStreaks.b * 0.4, awayFromSeam);
  // Along the shore and up the water's height alike, for foam on steep water - the front of white water, the mass
  // a landed lip throws up - where the readings laid on from above would be smeared down it.
  // (It runs down the water as white water tumbles: STEEP_FOAM_FALLS metres a second.)
  if (steep > STEEP_ENOUGH.x || overSeaLevel > PILED_FROM.x) {
    steepFoam = detailAt(vec2(directionFromCentre * STEEP_FOAM_ROUND, (overSeaLevel + uTime * STEEP_FOAM_FALLS) * 0.33),
      vec2(roundShoreSteps.x * STEEP_FOAM_ROUND, upWaterSteps.x * 0.33),
      vec2(roundShoreSteps.y * STEEP_FOAM_ROUND, upWaterSteps.y * 0.33));
  }
  #endif
  // The wave model says how much (waveFoam); the detail texture turns that into lace where it is thin and a white
  // sheet with holes where it is thick (soft patches only, further away, where the lace would be too fine to see).
  // The pattern drifts slowly with the ripples instead of racing ashore.
  // (the finest net only here and there: everywhere alike, it was a mesh stocking)
  float laceNear = max(foamSmall.a, foamFine.a * (0.35 + 0.95 * smoothstep(0.38, 0.62, foamSmall.b)));
  float laceFar = 0.22 + blotchesMedium * 0.36 + blotchesLarge * 0.30;
  #ifdef WATER_STANDS_STEEP
  // (Foam the waves leave is torn into holes of every size, from a finger's width to a stride and more. So the
  // small net fills the meshes of the broad one here, and there leaves them open. With the small one alone a
  // sheet of foam was a honeycomb.)
  float smallNetHere = 1.0 - SMALL_LACE_GIVES_WAY * smoothstep(0.42, 0.58, foamBroad.b);
  // (Its threads are stout here and thin there, and in places the small net is strung across its meshes.)
  float broadThreads = smoothstep(BROAD_LACE_THREADS.x, BROAD_LACE_THREADS.y, foamBroad.a)
    * mix(THREADS_THIN_TO, 1.0, smoothstep(0.35, 0.60, laceBends.b));
  float strungAcross = smoothstep(0.35, 0.95, foamSmall.a) * smoothstep(0.45, 0.62, laceBends.a);
  broadThreads = max(broadThreads, STRUNG_ACROSS * strungAcross);
  laceNear = max(0.9 * broadThreads, laceNear * smallNetHere);
  laceFar = mix(laceFar, 0.05 + 0.78 * broadThreads + 0.14 * foamBroad.b, 0.9);
  #endif
  laceNear = laceNear * 0.6 + (foamSmall.b + foamFine.b) * 0.2;
  float lace = mix(laceNear, laceFar, smoothstep(8.0, 30.0, cameraDistance)) * 0.62 + shoreStreak * 0.38;
  // (on steep water the pattern is the reading laid along it, drawn out into streaks the way the water falls)
  float steepLace = mix(steepFoam.a * 0.55 + steepFoam.b * 0.45, fallingStreak, 0.45) * awayFromSeam
    + 0.5 * (1.0 - awayFromSeam);
  lace = mix(lace, steepLace, steep);
  // (The white mass is no lace at all, nor a falling sheet: it is thick white water, in lumps.)
  float wholeMass = smoothstep(MASS_IS_WHOLE.x, MASS_IS_WHOLE.y, whiteMass);
  lace = mix(lace, 0.6 + 0.4 * massOpenness, wholeMass);
  // (Nor is the falling lip, which has lumps of its own: the lace on it was a skin of little cells.)
  lace = mix(lace, 0.46 + 0.36 * lipWhite, ofLip);
  // (where the lace pattern is above this the foam is white, below it blue-grey)
  float whiteLaceThreshold = 0.3;
  // (how far this is the thin sheet of water on the sand: below)
  float onSand = 0.0;
  if (wavesMayFoam) {
    // (how far this is the thin sheet on the sand, where foam stays lace: above)
    onSand = 1.0 - smoothstep(SHEET_ON_SAND_UNDER.x, SHEET_ON_SAND_UNDER.y, waterDepth);
    // (With none of the waves' foam here, the threshold is what laceThreshold gives for none, and only the foam
    // round a rock is left to draw.)
    whiteLaceThreshold = 1.0;
    if (waveFoam > 0.0) {
      // The foam's edge towards the beach is scalloped: it reaches the sand in tongues a few strides across, and
      // between them thins out short of it. (The wave model ends the foam along one even line, a stride off the
      // beach. The tongues stand still on the beach, as a beach's cusps do. Not a wave's own white water, which ends by
      // itself: between the tongues it was cut through, and showed its bare blue front in windows a stride wide.)
      float foamOfWaves = waveFoam;
      if (metresOffBeach < SCALLOPS_REACH + 1.5) {
        float betweenTongues = 1.0 - smoothstep(0.3, 0.75, noise(xz * SCALLOPS_A_METRE));
        foamOfWaves *= mix(smoothstep(-0.4, 0.8, metresOffBeach - SCALLOPS_REACH * betweenTongues), 1.0, whiteMass);
      }
      // only foam the waves made; no standing lace along the beach
      float foamAmount = clamp(foamOfWaves * (0.75 + 0.5 * blotchesMedium), 0.0, 1.0);
      #ifdef WATER_STANDS_STEEP
      // (Lying foam is thick here and thin a stride away: thick everywhere, it was a sheet of paper. Not the white
      // mass nor what the lip has just made, which is white all through.)
      float lies = (1.0 - whiteMass) * (1.0 - steep) * (1.0 - onSand)
        * (1.0 - smoothstep(FOAM_IS_FRESH.x, FOAM_IS_FRESH.y, waveFoam));
      // (And it is never so thick that it closes over the holes of its lace: behind each wave lay a sheet of white
      // paper, where the sea shows through in a hundred windows as soon as the crest has gone by.)
      foamAmount = mix(foamAmount, min(foamAmount, LYING_FOAM_AT_MOST), (1.0 - wholeMass) * (1.0 - steep) * (1.0 - onSand));
      foamAmount *= mix(1.0, mix(FOAM_THINS_TO, 1.0, smoothstep(0.40, 0.62, foamBroad.b)), lies);
      #endif
      // the sheet of water sliding up and down the sand carries a white edge and a little lace, not a grey veil
      float offTheSheet = max(smoothstep(0.03, 0.15, waterDepth), smoothstep(0.4, 0.8, foamOfWaves));
      foamAmount *= mix(0.3, 1.0, offTheSheet);
      float threshold = mix(laceThreshold(foamAmount), laceThresholdOnSand(foamAmount), onSand);
      whiteLaceThreshold = max(threshold, -0.05);
      foam = foamAsLace(foamAmount, threshold, lace, LACE_SOFTENS * cameraDistance);
      // from far off the lace is too fine to see: thin foam then reads as a pale veil, patchier where it is thinner
      float veil = clamp(foamAmount * (0.30 + 1.1 * lace), 0.0, 1.0);
      foam = mix(foam, veil, smoothstep(LACE_SEEN_FROM.x, LACE_SEEN_FROM.y, cameraDistance) * offTheSheet);
      foam = max(foam,
        smoothstep(mix(0.72, FOAM_COVERS_FROM, onSand), 1.0, max(foamAmount, foamOfWaves * max(whiteMass, steep))) * (0.55 + 0.45 * smoothstep(0.3, 0.7, lace)));
      // a line of foam at the very edge of moving water (not round a still puddle lying in a dip in the sand)
      float waterEdge = 1.0 - smoothstep(0.0, WATERS_EDGE_UNDER, waterDepth);
      foam = max(foam, waterEdge * smoothstep(0.45, 0.75, lace + 0.15) * smoothstep(LEAST_FOAM_SEEN.x, 0.22, foamOfWaves));
    }
    float churned = clamp(waveHeight * 3.0 + waveFoam, 0.0, 1.0);
    foam = max(foam, foamRoundRocks * smoothstep(0.45, 0.75, lace + 0.30 * churned));
  }
  // (All of the foam's shading is worked out only where there is foam: over most of the sea there is none.)
  if (foam > 0.0) {
    #include "foam-shaded"
  }
}
#endif
// water under a few cm deep is invisible unless it carries foam
opacity = max(opacity * smoothstep(0.01, 0.12, waterDepth), foam * smoothstep(0.0, 0.045, waterDepth));

#ifdef WATER_IS_BREAKER
// (Behind the thin sheet of a lip is the wave that throws it, and not the reef the picture of the floor would show.)
opacity = mix(opacity, 1.0, ofLip);
#endif
