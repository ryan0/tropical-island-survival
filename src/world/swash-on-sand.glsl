// The swash on the ocean's beach: the sheet of water each wave throws up the sand, with the froth its front pushes along,
// the lace behind that and the thread of foam it leaves where it stopped; and the sand it has wetted, which shines until
// the water has sunk in. Drawn by the sand's shader, for only that knows just where the ground meets the water
// (docs/DEVICE_NOTES.md), from sea/swash-picture.ts, which says how high the sheet stands in each direction.
//
// Heights are metres above the still sea. A sheet's edge stands higher here and lower a stride on, in tongues, shaped by
// that sheet's own number; and what lies on it goes up the sand and back with it.
//
// Needs groundNoise, groundInADot, groundStepX and groundStepY (ground-colour/noise.glsl), BEACH_RISES and
// SHEET_SLIDES_FOR_ONE (terrain-materials.ts), and TRACE_SINKS (sea/swash-picture.ts).

#ifdef SWASH_KEPT
#include "swash-edge"

// How wet the swash has made the sand here, 0 to 1: sandWithSwash says, for whoever draws the sand's relief.
float wettedBySwash = 0.0;
// And how much of the sky it mirrors, 0 to 1. (The sky's own light, which no lamp lights: it is added to the sand's when
// that has been lit. Mixed into the sand's colour it was dimmed with it, and a wet beach at sundown was brown.)
float skyInSwash = 0.0;

const float TONGUES_REACH = 1.0 + 0.5 * (1.05 + 0.24 + 0.16);
// The froth at its front: so wide in metres, on a sheet hardly there and on a big one. It is thrown up with the sheet and
// has begun to go by the time that is at its highest (sheetIsOn); and its outline swells and draws in by so much.
const vec2 FROTH_WIDE = vec2(0.10, 0.42);
const vec2 FROTH_GOES = vec2(0.75, 1.45);
const float FROTH_LOBES = 0.36;
// It floats, and so lies on no sand that is under the sea: it comes between these heights over the sea's edge. (A sheet sets
// out from below that level, and its froth, drawn on the sea's floor there, was seen through the water: a hard white band
// that ran up the beach a metre ahead of each wave.)
const vec2 FROTH_FLOATS = vec2(-0.05, 0.015);
// The lace behind it reaches so far back, in metres, is so thick at its thickest, and is gone when the sheet is so far on.
const vec2 LACE_REACHES = vec2(0.7, 3.6);
const float LACE_THICKEST = 0.60;
const vec2 LACE_GOES = vec2(1.0, 1.95);
// It is made of the one detail picture, laid five ways, so many tiles to a metre and some of them turned: the bends in
// the lace (metres, the most), its broad net and its small one, the lumps of the froth and the bubbles on them. (Laid
// larger, the broad net's threads were rows of the picture's own dots.)
const mat2 LACE_BENDS = mat2(0.055, 0.0, 0.0, 0.055);
const float LACE_BENDS_BY = 1.9;
const mat2 BROAD_LACE = mat2(0.27, 0.0, 0.0, 0.27);
const mat2 SMALL_LACE = mat2(0.0, -0.62, 0.62, 0.0);
const mat2 LUMPS = mat2(0.62, 0.0, 0.0, 0.62);
const mat2 BUBBLES = mat2(0.0, 2.3, -2.3, 0.0);
// A lump of froth, and a bubble on it, is a cell of that picture's net, and the net is the dark between them.
const vec2 FROTH_CREVICES = vec2(0.30, 0.95);
// It is drawn out down the sand, so many times as long as it is wide, and by so much more by the time it has slid back.
const vec2 DRAWN_OUT = vec2(1.25, 0.65);
// The net of light its ripples throw on the sand under it: the caustics' picture, laid far finer than on the sea's floor,
// for they are a hand's breadth long at the most. How much it lights and darkens, and what light it leaves as it is
// (light-net.glsl).
const mat2 SMALL_NET = mat2(1.9, 0.0, 0.0, 1.9);
const mat2 SMALLEST_NET = mat2(2.5, -3.3, 3.3, 2.5);
// They drift, each its own way, in metres a second: with the sheet alone, the net stood still wherever the sheet had come
// to rest.
const vec2 SMALL_NET_DRIFTS = vec2(0.075, 0.040);
const vec2 SMALLEST_NET_DRIFTS = vec2(-0.055, 0.085);
// A film of water has none: it comes in over so many metres behind the edge of a sheet running up, and of one that has slid
// back; and under the still sea over these depths.
const vec2 SMALL_NET_COMES_IN = vec2(0.25, 1.8);
const vec2 SMALL_NET_UNDER = vec2(0.02, 0.17);
const float SMALL_NET_LIGHTS = 0.18;
const float SMALL_NET_LEAVES = 0.75;
// The broad net's threads are cut from its picture between these; the small net is strung in its meshes here and there; and
// thin foam's threads draw in so far before they fade instead.
const vec2 THREADS_CUT = vec2(0.25, 0.95);
const float THREADS_THINNEST = 0.36;
// The lip of a film of water, where no froth hides it: rounded, as a drop's edge is, it bends the sun's light in from the
// sand just outside it, which is a thin dark line, to a thin bright one just within. So wide (metres), so much darker and
// lighter. (Without it the sheet was told from the wet sand by a twentieth of its lightness, and faded out.)
const float LIP_WIDE = 0.009;
const vec2 LIP_SHOWS = vec2(0.14, 0.25);
// (of its widths, before and behind the edge: further off there is nothing of it)
const float LIP_IS_GONE = 4.0;
// Between waves the sea has an edge of its own, which goes down the sand after each and comes up with the next
// (swash-picture.frag.glsl says where it stands). It is as uneven as this, over a stride and over a hand's breadth (metres of
// height); and its lip shows here more and there less, between these shares of a running sheet's. (A sheet slides back to
// below that edge, and until the next wave there was none anywhere. Even all along, it was a drawn line.)
const vec2 LAPS_UNEVENLY = vec2(0.045, 0.014);
const vec2 STILL_LIP = vec2(0.12, 0.75);
// A running sheet's lip comes and goes too, in patches of a hand or two, down to this share of itself.
const float LIP_LEAST = 0.12;
const float LIPS_TO_A_METRE = 3.0;
// What of a sheet lies ahead of its edge (the outline of its froth, its lip, its thread of foam) is no further ahead than so
// many metres of sand and so many of its softened edges; and behind its front the froth is gone within so many times its
// width. Beyond these nothing of it is worked out: change them with what they bound.
const vec2 AHEAD_OF_AN_EDGE = vec2(0.4, 6.0);
const float FROTH_IS_GONE = 2.8;
// A sheet with a reach of the first of these is only a film of water, one of the second has all of this.
const vec2 SHEET_IS_BIG = vec2(0.05, 0.30);
// The thread of foam left where it stopped is so wide (metres) and lasts so long (seconds).
const float THREAD_WIDE = 0.035;
const float THREAD_LASTS = 4.5;

const vec3 SHEET_TINT = vec3(0.925, 0.948, 0.945);
const vec3 SHINING_SAND = vec3(0.93, 0.92, 0.905);
// (Measured: beside itself dry, a photograph's wet sand has so much of the red, the green and the blue: the same sand, darker.
// With a quarter of the blue taken out it was another sand, tan beside white.)
const vec3 WET_SAND = vec3(0.865, 0.840, 0.805);
// Packed flat it is still grains, light and dark, and nothing else is on it close to.
const float WET_GRAINS = 0.15;
// Froth where the sun is on it and where it is not (against sand that is nearly white, it is by its shade that it is told).
const vec3 FROTH = vec3(0.81, 0.825, 0.84);
const vec3 FROTH_SHADED = vec3(0.46, 0.50, 0.56);
// (Measured beside the wave it came from, with the sun low on either side of the day: as warm as that, and nearly as light.)
const vec3 FROTH_WITH_SUN_LOW = vec3(1.42, 1.40, 1.33);

// What a sheet left where it stopped, `ago` seconds since: (how the sand shines, 0 to 1; the thread of foam, 0 to 1).
vec2 traceOfSheet(vec2 xz, float height, float reach, float ago, float number, float soft) {
  float top = sheetEdgeAt(xz, reach, number);
  float under = (top - height) / BEACH_RISES;
  float shines = smoothstep(-0.05, 0.35, under - max(ago, 0.0) * TRACE_SINKS / BEACH_RISES);
  // (seen through the water beside it, it is a line in a picture of half as many dots: no thinner than a dot of that)
  float wide = max(THREAD_WIDE, 2.2 * soft);
  float thread = exp(-(under - 0.05) * (under - 0.05) / (wide * wide)) * (THREAD_WIDE / wide)
    * smoothstep(0.38, 0.62, groundNoise(xz * 1.3 + number * 2.9)) * exp(-max(ago, 0.0) / THREAD_LASTS);
  return vec2(shines, thread) * step(0.0, ago) * smoothstep(SHEET_IS_BIG.x, SHEET_IS_BIG.y, reach);
}

// The detail picture on the sheet, laid so. (By how far apart the dots lie on the sand, and not on the sheet: this is
// asked inside a branch, and from one sheet to the next the place on it leaps.)
vec4 laidOnSheet(vec2 place, mat2 laid) {
  return texture2DGradEXT(uDetail, laid * place, laid * groundStepX, laid * groundStepY);
}
// (The net softer than it need be: under the sea's surface beside it the same net is seen through a picture of half as many
// dots, and where the one gave way to the other there was a line.)
const float NET_SOFTENED = 1.9;
float lightOnSheet(vec2 place, mat2 laid) {
  mat2 softened = laid * NET_SOFTENED;
  return CAUSTICS_BRIGHTEST * texture2DGradEXT(uCaustics, laid * place, softened * groundStepX, softened * groundStepY).g;
}

// A row of the swash's picture in this direction. Where one sheet gives way to another between two of its dots, it is the
// nearer dot's: blended, their numbers ran through all the numbers between, and the foam with them, in a sheaf of streaks.
// (tells: 1 for the part that is the sheet's number.)
const float ONE_SHEET_WITHIN = 0.02;
vec4 swashRow(float roundTheShore, float row, vec4 tells) {
  vec4 between = texture2D(uShoreNow, vec2(roundTheShore, row));
  vec4 nearest = texture2D(uShoreNow, vec2((floor(roundTheShore * SWASH_DIRECTIONS) + 0.5) / SWASH_DIRECTIONS, row));
  return abs(dot(between - nearest, tells)) < ONE_SHEET_WITHIN ? between : nearest;
}

// How the light of the sky comes off still water, looked at so far from straight down (Schlick's rule).
float mirrors(float cosine) {
  float slant = 1.0 - clamp(cosine, 0.0, 1.0);
  float squared = slant * slant;
  return 0.02 + 0.98 * squared * squared * slant;
}

// The beach's sand at xz, `height` above the still sea, with the swash on it. grain: how light its grains are here, about 0.
// seasEdge: how high the sea's edge stands now where no sheet covers it, in metres above the still sea. roundTheShore: the
// direction from the centre, 0 to 1. offTheShore: metres out from the shoreline there, below 0 up the beach. outwards: the
// way out to sea. towardsEye: of length 1. towardsSun: the level way to it. daylight: 0 to 1.
vec3 sandWithSwash(vec3 sand, float grain, vec2 xz, float height, float seasEdge, float roundTheShore, float offTheShore,
                   vec2 outwards, vec3 towardsEye, vec2 towardsSun, float daylight) {
  vec4 sheet = swashRow(roundTheShore, SWASH_ROW_OF_SHEET, vec4(0.0, 0.0, 0.0, 1.0));
  vec4 next = swashRow(roundTheShore, SWASH_ROW_OF_NEXT_SHEET, vec4(0.0, 0.0, 0.0, 1.0));
  vec4 before = swashRow(roundTheShore, SWASH_ROW_OF_TRACE, vec4(0.0, 0.0, 1.0, 0.0));
  before.w = texture2D(uShoreNow, vec2(roundTheShore, SWASH_ROW_OF_TRACE)).w;
  float on = sheet.y;
  float reach = sheet.z;
  float number = sheet.w;
  float big = smoothstep(SHEET_IS_BIG.x, SHEET_IS_BIG.y, reach);
  // (how much of the slope a dot takes in, in metres, by which every edge is softened)
  float soft = clamp(0.7 * groundInADot, 0.010, 0.6);

  // The sand: dark and flat as far up as the largest waves come.
  vec2 alongTheEdge = xz + outwards * height * (1.0 - STRAYS_DOWN_THE_SAND) / BEACH_RISES;
  float wetEdge = sheetEdgeAt(alongTheEdge * 0.5, before.w, 0.0);
  float wet = 1.0 - smoothstep(-0.015, 0.02 + 0.3 * soft, height - wetEdge);
  sand *= mix(vec3(1.0), WET_SAND, wet) * (1.0 + WET_GRAINS * grain * wet);
  wettedBySwash = wet;

  // Above where any sheet has just been, or the sea stands, that is all.
  float aheadOfAnEdge = AHEAD_OF_AN_EDGE.x + AHEAD_OF_AN_EDGE.y * soft;
  float highestEdge = max(TONGUES_REACH * max(max(sheet.x, next.x), max(reach, before.x)), seasEdge);
  if (height > highestEdge + aheadOfAnEdge * BEACH_RISES) return sand;

  // How far this is behind the sheet's edge, in metres down the sand; ahead of it below 0.
  float behindEdge = (sheetEdgeAt(alongTheEdge, sheet.x, number) - height) / BEACH_RISES;
  // The front whose froth may lie here: the sheet's own, or that of the next, which runs up over it. (Drawn only once it
  // was the higher of the two, the next one's froth was there from nowhere, in patches.)
  // (Asked only where it can be: its tongues reach no higher than so many times its height.)
  float behindNext = -1.0;
  if (next.y < FROTH_GOES.y && next.x * TONGUES_REACH > height - FROTH_LOBES * BEACH_RISES) {
    behindNext = (sheetEdgeAt(alongTheEdge, next.x, next.w) - height) / BEACH_RISES;
  }
  bool isOfNext = behindNext > -FROTH_LOBES;
  vec4 front = isOfNext ? next : sheet;
  float behindTheFront = isOfNext ? behindNext : behindEdge;
  float frontBig = smoothstep(SHEET_IS_BIG.x, SHEET_IS_BIG.y, front.z);
  float fresh = (1.0 - smoothstep(FROTH_GOES.x, FROTH_GOES.y, front.y)) * smoothstep(FROTH_FLOATS.x, FROTH_FLOATS.y, height - seasEdge);

  // The froth at the front is a heap of lumps, and its outline (which is the sheet's too) swells and draws in with them.
  float frothWide = mix(FROTH_WIDE.x, FROTH_WIDE.y, frontBig);
  bool isByTheFront = behindTheFront > -aheadOfAnEdge && behindTheFront < FROTH_LOBES + FROTH_IS_GONE * frothWide;
  vec4 lumps = vec4(0.5);
  vec4 bubbles = vec4(0.5);
  float heaped = 0.6;
  float lobes = 0.0;
  if (fresh > 0.0 && (isByTheFront || abs(behindEdge) < aheadOfAnEdge)) {
    vec2 onFront = xz + outwards * front.x / BEACH_RISES + front.w * 5.3;
    lumps = laidOnSheet(onFront, LUMPS);
    bubbles = laidOnSheet(onFront, BUBBLES);
    heaped = 1.0 - 0.55 * smoothstep(FROTH_CREVICES.x, FROTH_CREVICES.y, lumps.a)
      - 0.45 * smoothstep(FROTH_CREVICES.x, FROTH_CREVICES.y, bubbles.a);
    lobes = FROTH_LOBES * fresh * (0.75 * (lumps.b - 0.5) + 0.35 * (heaped - 0.6));
  }

  // The water: under a sheet, and under the sea that stands beyond.
  float inSheet = smoothstep(-soft, soft, behindEdge + lobes);
  // (There is water on it under a sheet and under the still sea alike: a sheet slides back to below that, and there its
  // edge was a line that stood on the floor until the next wave.)
  float edgeHere = seasEdge + dot(LAPS_UNEVENLY, vec2(groundNoise(xz * 0.62 + 40.0), groundNoise(xz * 2.7 + uTime * 0.12)) - 0.5);
  float behindStillEdge = (edgeHere - height) / BEACH_RISES;
  float underWater = max(inSheet, smoothstep(-soft, soft, behindStillEdge));
  // (shining where the last sheets have just been)
  float agoHighest = (on - 1.0) * SHEET_SLIDES_FOR_ONE * sqrt(max(reach, 1e-4));
  vec2 trace = max(traceOfSheet(alongTheEdge, height, reach, on < 1.0 ? -1.0 : agoHighest, number, soft),
    traceOfSheet(alongTheEdge, height, before.x, before.y, before.z, soft));
  float shines = max(trace.x * wet, underWater);
  sand *= mix(vec3(1.0), SHINING_SAND, shines) * mix(vec3(1.0), SHEET_TINT, underWater);
  float comesInOver = mix(SMALL_NET_COMES_IN.x, SMALL_NET_COMES_IN.y, smoothstep(0.9, 1.8, on));
  float netShows = max(inSheet * smoothstep(0.0, comesInOver, behindEdge), smoothstep(SMALL_NET_UNDER.x, SMALL_NET_UNDER.y, seasEdge - height));

  // It is clear, over a net of light, and a mirror at a low angle, shaken by its own ripples.
  vec4 bends = vec4(0.5);
  vec4 broadLace = vec4(0.5);
  vec4 smallLace = vec4(0.5);
  if (max(shines, netShows) > 0.0) {
    // What lies on the water goes with it: so it is read where this water was when the sheet set out.
    float drawnOut = DRAWN_OUT.x + DRAWN_OUT.y * max(on - 1.0, 0.0);
    vec2 onSheet = xz + outwards * sheet.x / BEACH_RISES + number * 5.3;
    // (By the true metres from the shoreline, and not by how far behind the edge its height says it is: that goes by one
    // slope for every beach, and where one is half as steep again the lace was drawn out without end, into a comb.)
    float metresFromEdge = offTheShore + sheet.x / BEACH_RISES;
    vec2 onNet = onSheet - outwards * metresFromEdge * (1.0 - 1.0 / drawnOut);
    bends = laidOnSheet(onNet, LACE_BENDS);
    vec2 bent = onNet + LACE_BENDS_BY * (bends.rg - 0.5);
    broadLace = laidOnSheet(bent, BROAD_LACE);
    smallLace = laidOnSheet(bent, SMALL_LACE);
    if (netShows * daylight > 0.0) {
      // (not by the sheet's number, as its foam is: where one sheet gives way to the next the net would leap)
      // (and it goes down the sand with the sea's own edge where that is the higher)
      vec2 underRipples = xz + outwards * max(sheet.x, seasEdge) / BEACH_RISES + 0.25 * (bends.rg - 0.5);
      float netLight = lightOnSheet(underRipples + SMALL_NET_DRIFTS * uTime, SMALL_NET)
        * (0.45 + 0.55 * lightOnSheet(underRipples + SMALLEST_NET_DRIFTS * uTime, SMALLEST_NET)) - SMALL_NET_LEAVES;
      sand *= 1.0 + SMALL_NET_LIGHTS * clamp(netLight, -1.0, 1.6) * daylight * netShows;
    }
    vec2 ripples = (broadLace.rg + smallLace.rg - 1.0) * 0.5;
    float cosine = towardsEye.y + dot(ripples, towardsEye.xz) * mix(0.05, 0.5, underWater);
    // (to an eye in the air: one under water has the sheet's other side before it)
    skyInSwash = shines * mirrors(cosine) * (1.0 - uUnderWater);
    sand *= 1.0 - skyInSwash;
  }

  // (drawn wider where a dot takes in more than its width, and by so much fainter)
  float lipWide = max(LIP_WIDE, 1.3 * soft);
  float withinLip = max(behindEdge + lobes, behindStillEdge) / lipWide;
  if (abs(withinLip) < LIP_IS_GONE) {
    float ofSheet = smoothstep(-lipWide, lipWide, behindEdge + lobes - behindStillEdge);
    float lip = LIP_SHOWS.y * exp(-(withinLip - 1.1) * (withinLip - 1.1)) - LIP_SHOWS.x * exp(-2.0 * (withinLip + 0.3) * (withinLip + 0.3));
    lip *= mix(mix(STILL_LIP.x, STILL_LIP.y, smoothstep(0.3, 0.7, groundNoise(xz * 0.9 + uTime * 0.08))),
      mix(LIP_LEAST, 1.0, smoothstep(0.40, 0.63, groundNoise(xz * LIPS_TO_A_METRE + uTime * 0.05))), ofSheet);
    sand *= 1.0 + lip * sqrt(LIP_WIDE / lipWide) * daylight * (1.0 - 0.8 * fresh * frontBig);
  }

  // The foam: froth heaped at the front, with its shade on the sand before it; lace behind; a thread where it stopped. Both
  // are one pattern, that shows where it is higher than the foam is thin.
  float behindFront = max(behindTheFront + lobes, 0.0);
  float froth = fresh * mix(0.6, 1.0, frontBig) * exp(-behindFront * behindFront / (frothWide * frothWide))
    * smoothstep(-soft, soft, behindTheFront + lobes);
  float laceThick = LACE_THICKEST * big * (1.0 - smoothstep(LACE_GOES.x, LACE_GOES.y, on))
    * (1.0 - smoothstep(0.0, mix(LACE_REACHES.x, LACE_REACHES.y, big), max(behindEdge, 0.0))) * (0.45 + 1.1 * bends.b);
  float thick = max(froth, laceThick);
  // (The small net fills the meshes of the broad one here, and there leaves them open.)
  float threads = smoothstep(THREADS_CUT.x, THREADS_CUT.y, broadLace.a) * mix(0.62, 1.0, smoothstep(0.35, 0.60, bends.b));
  float smallHere = 0.35 + 0.6 * smoothstep(0.40, 0.60, broadLace.b);
  float net = max(0.92 * threads, smallLace.a * smallHere) * 0.8 + 0.4 * (broadLace.b - 0.4);
  float pattern = mix(net, 0.52 + 1.1 * (lumps.b - 0.5) + 0.9 * (heaped - 0.6), froth);
  // (Thin foam fades, and its threads draw in only so far: narrower than the picture's own dots, one was a row of beads.)
  float cut = 1.0 - 1.15 * max(thick, THREADS_THINNEST);
  float foam = smoothstep(0.0, THREADS_THINNEST, thick) * smoothstep(cut, cut + mix(0.42, 0.24, froth) + 0.3 * soft, pattern) * inSheet;
  float shade = (1.0 - smoothstep(0.0, 0.10, -behindTheFront - lobes)) * step(behindTheFront + lobes, 0.0) * fresh * frontBig;
  sand *= 1.0 - 0.22 * shade * daylight;
  // (the froth is lit as a heap of lumps, bright towards the sun and in shade away from it and at its foot)
  vec2 tilt = (lumps.rg - 0.5) + 0.7 * vec2(bubbles.g - 0.5, 0.5 - bubbles.r);
  float lit = 0.60 - 1.5 * dot(tilt, towardsSun) + 0.7 * (lumps.b - 0.5) + 1.1 * (heaped - 0.6) - 0.35 * exp(-behindFront / 0.05);
  vec3 white = mix(FROTH_SHADED, FROTH, clamp(mix(0.85, lit, froth), 0.0, 1.0));
  float covers = max(foam * mix(0.72, 0.97, froth), 0.75 * trace.y * (1.0 - inSheet * fresh));
  covers *= 0.7 + 0.3 * daylight;
  skyInSwash *= 1.0 - covers;
  // (The lamp that lights the sand is ruddier with the sun low than the light the sea's foam is given: in it alone the
  // froth was tan beside a white wave.)
  return mix(sand, white * mix(vec3(1.0), FROTH_WITH_SUN_LOW, (1.0 - daylight) * smoothstep(-0.10, 0.04, uSunDirection.y)), covers);
}
#endif
