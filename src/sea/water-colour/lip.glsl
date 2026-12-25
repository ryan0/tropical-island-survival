// The falling lip: clear water over the bend and white strands below it. Only the breaker's mesh has one.
//
// Goes by lying-foam.glsl, wave-face.glsl and functions/lip.glsl. Sets ofLip, underLip, lipEdge, lipWhite, lipLit and
// lipGroove; the lip's colours are foam-shaded.glsl's.

// The falling lip is clear water where it bends over the crest, and from just under the bend a sheet of white water,
// drawn out in strands and knotted in lumps, with dark gashes between them. (White veils on clear water, as it was once,
// are the other way about: they were strokes of a brush.) Its lumps are the billows', read twice, larger and finer: so many
// times round the atoll, so many times for each metre down the lip, and leaning by so much, or they fall in rows. A gash is
// where the picture's creases are as deep as this.
const vec2 LIP_LUMPS_ROUND = vec2(390.0, 1130.0) / FULL_TURN;
const vec2 LIP_LUMPS_DOWN = vec2(0.17, 0.55);
const vec2 LIP_LUMPS_LEAN = vec2(0.06, -0.10);
const vec2 LIP_GASHES = vec2(0.22, 0.56);
const float LIP_LUMPS_TILT = 0.9;
// And long strands run down the whole of the fall, as water that is drawn out has: so many times round the atoll, so many
// for each metre down, leaning a little. By this share the sheet is strands and not lumps (all lumps, it was plaster), and
// this is how much they show in its light.
const float LIP_STRANDS_ROUND = 2300.0 / FULL_TURN;
const float LIP_STRANDS_DOWN = 0.10;
const float LIP_STRANDS_LEAN = 0.05;
const float LIP_IS_STRANDS = 0.6;
const float LIP_STRANDS_LIT = 1.4;
// The white begins this much of the way out along the lip, and is whole by there: thread by thread, each from its own
// height, and by so much sooner in some places than in others.
const vec2 LIP_TOP = vec2(-0.12, 0.62);
const float LIP_TOP_THREADS = 0.6;
const float LIP_TOP_PATCHY = 0.8;
// (On the shore less by either: on a sheet half a metre long, threads that each began at a height of their own were a fringe
// of fur, and patches a row of blots.)
const float SHORE_LIP_TOP_THREADS = 0.20;
const float SHORE_LIP_TOP_PATCHY = 0.25;
// (Threads long enough to run over the bend in one piece: the fine ones are foreshortened there to grains of rice. Two
// sets that do not keep step, so many times round the atoll and so many for each metre down: one alone was a comb.)
const vec2 LIP_LONG_ROUND = vec2(11900.0, 19300.0) / FULL_TURN;
const vec2 LIP_LONG_DOWN = vec2(0.16, 0.27);
// It whitens as it falls, from its edge back, as the foam that the wave model makes here goes from the first of these to the
// second (waveFoam): in tatters, by so much sooner and later with its lumps, and with the fine threads that are drawn out
// down it. (By the lumps alone the first of the white was a ring.)
const vec2 LIP_WHITENS = vec2(0.35, 0.80);
const vec2 LIP_TATTERS = vec2(0.6, 0.9);
// The lip of a small wave on the shore is a sheet of clear water, with this share of that white, and all of it only at its
// edge.
// (White all down, in water so clear, its threads were a comb.)
const float SHORE_LIP_IS_GLASS = 0.85;
// (And its patterns change so many times sooner on the way down it, for it falls less than half a metre: at the reef's
// measure none of them changed at all, and it was a row of even bars.)
const float SHORE_LIP_CHANGES_SOONER = 8.0;
// On the bend are the grooves it is drawn into, fine. They do not run straight down: they lean a little, and are drawn
// out unevenly, or they were a fence.
const vec2 LIP_THREADS_ROUND = vec2(14700.0, 5230.0) / FULL_TURN;
const vec2 LIP_THREADS_DOWN = vec2(1.9, 0.8);
const vec2 LIP_THREADS_LEAN = vec2(0.45, -0.16);
const float LIP_THREADS_UNEVEN = 1.1;
const float LIP_THREADS_UNEVEN_ROUND = 1050.0 / FULL_TURN;
// Its edge is torn as it falls: up to so much of the way back from its tip.
const float LIP_TORN = 0.16;
// Its finest threads are in light and in shade by so much: without them the sheet was a flat colour with dabs on it.
const float LIP_FINE_LIT = 1.8;
// Its edge is one bright, ragged line, about so many metres deep, that runs up into the sheet.
const float LIP_EDGE_DEEP = 0.35;
// (and no more than the outer part of a lip that has only begun to fall: all of it, it was white tape)
const vec2 LIP_EDGE_FROM = vec2(0.60, 0.92);
// (It comes as the lip grows so long, in wave heights: until then the lip's edge is the loose froth of surf-cloud.vert.glsl.)
const vec2 LIP_EDGE_COMES = vec2(0.60, 1.05);

float ofLip = 0.0;
float underLip = 0.0;
float lipEdge = 0.0;
float lipWhite = 0.0;
float lipLit = 1.0;
float lipGroove = 0.0;
#ifdef WATER_IS_BREAKER
// (The lip's lumps and grooves: they start from its tip and go with it.)
float lipDrawnOut = LIP_THREADS_UNEVEN * noise(vec2(directionFromCentre * LIP_THREADS_UNEVEN_ROUND, 0.5));
float downLip = vLip.y * mix(1.0, SHORE_LIP_CHANGES_SOONER, ofShore(metresOffBeach));
vec3 onLip = vec3(directionFromCentre, downLip, lipDrawnOut);
vec3 onLipStepX = dFdx(onLip);
vec3 onLipStepY = dFdy(onLip);
underLip = smoothstep(0.0, 1.0, -vLip.z) * awayFromSeam;
if (isLip) {
  vec4 lipFine = detailOnLip(onLip, onLipStepX, onLipStepY,
    vec3(LIP_THREADS_ROUND.x, LIP_THREADS_LEAN.x, 2.0), vec3(0.0, LIP_THREADS_DOWN.x, 0.0), 0.0);
  vec4 lipBroad = detailOnLip(onLip, onLipStepX, onLipStepY,
    vec3(LIP_THREADS_ROUND.y, LIP_THREADS_LEAN.y, 1.0), vec3(0.0, LIP_THREADS_DOWN.y, 0.7), 0.4);
  vec4 lipLumps = billowsOnLip(onLip, onLipStepX, onLipStepY,
    vec3(LIP_LUMPS_ROUND.x, LIP_LUMPS_LEAN.x, 0.05), vec3(0.0, LIP_LUMPS_DOWN.x, 0.0), 0.0);
  vec4 lipFroth = billowsOnLip(onLip, onLipStepX, onLipStepY,
    vec3(LIP_LUMPS_ROUND.y, LIP_LUMPS_LEAN.y, 0.2), vec3(0.0, LIP_LUMPS_DOWN.y, 0.0), 0.37);
  vec4 lipStrands = detailOnLip(onLip, onLipStepX, onLipStepY,
    vec3(LIP_STRANDS_ROUND, LIP_STRANDS_LEAN, 0.35), vec3(0.0, LIP_STRANDS_DOWN, 0.0), 0.13);
  float lipStrand = 0.55 * lipStrands.b + 0.25 * lipBroad.b + 0.20 * lipFine.b;
  float lipOpenness = mix(0.55 * lipLumps.a + 0.45 * lipFroth.a, 1.7 * lipStrand - 0.25, LIP_IS_STRANDS);
  float lipLongest = 0.55 * detailOnLip(onLip, onLipStepX, onLipStepY,
    vec3(LIP_LONG_ROUND.x, LIP_STRANDS_LEAN, 1.7), vec3(0.0, LIP_LONG_DOWN.x, 0.0), 0.61).b
    + 0.45 * detailOnLip(onLip, onLipStepX, onLipStepY,
    vec3(LIP_LONG_ROUND.y, -LIP_STRANDS_LEAN, -1.1), vec3(0.0, LIP_LONG_DOWN.y, 0.0), 0.27).b;
  float underTheBend = smoothstep(LIP_TOP.x, LIP_TOP.y, vLip.x + mix(LIP_TOP_THREADS, SHORE_LIP_TOP_THREADS, ofShore(metresOffBeach)) * (lipLongest - 0.5)
    + mix(LIP_TOP_PATCHY, SHORE_LIP_TOP_PATCHY, ofShore(metresOffBeach)) * (0.5 * lipStrands.b + 0.5 * lipLumps.b - 0.5));
  // (and it whitens as it falls, from its edge back, in tatters: the wave model says how far, waveFoam)
  float lipTattered = mix(lipLongest, 0.5 * lipBroad.b + 0.5 * lipFine.b, smoothstep(0.1, 0.5, vLip.x));
  float lipWhitens = smoothstep(LIP_WHITENS.x, LIP_WHITENS.y,
    waveFoam + LIP_TATTERS.x * (lipOpenness - 0.6) + LIP_TATTERS.y * (lipTattered - 0.5));
  lipWhite = underTheBend * lipWhitens * mix(0.25, 1.0, smoothstep(LIP_GASHES.x, LIP_GASHES.y, lipOpenness));
  lipWhite *= mix(1.0, mix(SHORE_LIP_IS_GLASS, 1.0, smoothstep(0.45, 1.0, vLip.x)), ofShore(metresOffBeach));
  lipLit = clamp(0.6 + LIP_LUMPS_TILT * ((lipLumps.g - 0.5) + 0.8 * (lipFroth.g - 0.5))
    + LIP_FINE_LIT * (lipFine.r - 0.5) + 0.5 * (lipOpenness - 0.6) + LIP_STRANDS_LIT * (lipStrand - 0.5), 0.0, 1.0);
  ofLip = max(vLip.z, 0.0) * awayFromSeam;
  // (how long the lip hangs, in wave heights: the metres from its tip over the share of it that they are)
  float lipHangs = (vLip.y + 0.03 * vWaveAhead.y) / ((1.0 - vLip.x + 0.02) * max(vWaveAhead.y, 0.1));
  float lipEdgeHere = LIP_EDGE_DEEP * (0.25 + 1.5 * lipFroth.a * (0.4 + 1.2 * lipBroad.b));
  lipEdge = ofLip * (1.0 - smoothstep(0.3, 1.0, vLip.y / lipEdgeHere))
    * smoothstep(LIP_EDGE_FROM.x, LIP_EDGE_FROM.y, vLip.x + 0.3 * (lipFroth.a - 0.5))
    * smoothstep(LIP_EDGE_COMES.x, LIP_EDGE_COMES.y, lipHangs) * mix(0.55, 1.0, smoothstep(0.3, 0.6, lipOpenness));
  lipWhite = max(lipWhite, lipEdge);
  lipLit = max(lipLit, lipEdge);
  float tornBack = LIP_TORN * (0.6 * lipFroth.a + 0.4 * lipBroad.b) * vLip.w;
  if (vLip.w > 0.05 && vLip.x > 1.0 - tornBack) discard;
  lipGroove = (0.6 * (lipFine.r - 0.5) + 0.7 * (lipBroad.r - 0.5)) * ofLip * (1.0 - smoothstep(0.15, 0.6, vLip.x));
}
#endif
