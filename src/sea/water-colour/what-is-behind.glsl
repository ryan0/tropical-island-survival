// What is behind the surface, read bent from the picture of what is under the sea (under-water-picture.ts).
//
// Goes by wind-on-water.glsl and white-water.glsl. Sets behind, its colour, and depthBehind, how far under the still sea it
// lies.

// The surface reads what is behind it from the picture of what is under the sea (under-water-picture.ts), which
// holds each thing where it seems to be through a flat sea (raised-through-surface.glsl). The ripples bend the
// eye's line a little more: a ray that goes into water through a slope is turned by a quarter of the slope, so
// it lands that share of the thing's depth to one side; this is that share, and the depth it is taken over at
// most (m). (At 0.3 a stone's width changed by a third from one moment to the next: if what is under the water
// still wobbles too much on the phone, this is the number.)
// It is the broad ripples that bend it, and the fine ones only by a share of their slope
// (uFineRipplesBend, whose level shared-uniforms.ts gives): bent by all of them, everything under shallow water
// shivered, which was a third of all that moved on the screen there and tiring to look into; the slow sway is
// the others'. (The surface's own streaks of sky and its glints still go by every ripple.)
const float BENDS = 0.14;
// (And by this share of the broad ones': they are as short as a stride and run as fast as real ones do, and bent by all of
// their slope, the dark things on a lagoon's floor changed shape ten times a second.)
const float BROAD_RIPPLES_BEND = 0.3;
// What the fine ripples do in place of bending: each is a small lens that throws what is under it a little
// way off, now to this side and now to that, many times a second, and the eye takes the sum for softness.
// Real water moves the image of its floor by a share of the ripple's slope times the water's depth that is a
// quarter looking straight down and close on twice the depth looking along the sea
// (docs/research/seeing-through-water-from-a-low-eye.md): so from a low eye the far floor, which is drawn
// squeezed up under the surface, is smeared out of all detail, where drawn sharp it crawled as the eye moved.
// This is the slope the smear is worked out for, in the island's usual breeze: a light breeze's ripples slope
// about a tenth, one way and the other.
const float SMEARED_BY_FINE_RIPPLES = 0.08;
// (And a liberty: real ripples smear the floor by the feet a little too. Ours is left sharp where the eye looks
// down on it more steeply than the second of these, the sine of the angle below level, and smeared in full
// where it looks down less steeply than the first: the sand's ripples and the net of light at a wader's feet
// are the best of the water's look, and it is the far floor that crawled.)
const vec2 SMEARED_LOOKING_DOWN = vec2(0.22, 0.6);
const float MOST_SMEARED_OVER = 8.0;
// The picture's smaller copies are its softer ones, and a smear is read from the copy whose dots are this share
// of the smear across, at four spots this share of the smear out from the middle, set askew to the copy's own
// rows. (One reading of the copy as coarse as the whole smear showed that copy's dots: blocks of one colour,
// that jumped from dot to dot as the eye moved. Four of a finer copy, half a dot apart, run into one another.)
const float SMEAR_COPYS_DOT = 0.75;
const vec2 SMEAR_READ_OUT_AT = vec2(0.36, 0.12);
const float BENDS_NO_DEEPER_THAN = 5.0;
// (Wherever the surface is drawn, it is drawn whole, over the picture: only the picture holds what is seen
// through water. The frame's own drawing, straight behind the surface, was let show through the shallowest
// water at first, being sharper: but it is drawn by straight lines, and looking along a shore a straight line
// through even a film of water runs on over the falling floor to something else. A dark line lay along the
// beach's edge, with whatever stood off the shore showing in it a second time, where it truly stands.)
// Water so many metres deep hides all that is under it, to the last shade a screen has (hiddenByWater, water-veil.glsl).
const float NOTHING_SHOWS_FROM = 25.0;
// The picture is half as fine as the screen, and along the outline of a thing that stands out of the sea its
// dots are part that thing and part the sea floor beyond: their depth reads as next to nothing, and their colour
// is the thing's, smeared a dot or two over the water. So where the picture says the thing behind lies in less
// than the first of these depths of water, and the water at this spot is deeper than the second (m), the
// picture is looked at this many dots of the screen to each side, and the deepest of what is found is taken.
const vec2 OUTLINE_SUSPECTED = vec2(0.12, 0.25);
// Water this deep (m) read behind a spot whose floor is land out of the picture means the picture holds
// nothing there: no sheet on a beach is so thick.
const float DEEP_OVER_LAND = 0.5;
const float OUTLINE_LOOKED_PAST = 4.0;
// The picture is drawn for a flat sea at its still level. Where a wave has run up a beach the surface lies on
// sand that stands above that level, and where it has drawn back, on sand below it: that sand is in the picture
// lower or higher than it is, by its height from the still sea (raised-through-surface.glsl), and the surface
// reads it from there. Only where the water is a sheet on the sand, thinner than the first of these (m), and
// not at all where it is deeper than the second: read so under a swell, the whole floor would heave with it.
const vec2 A_SHEET_ON_THE_SAND = vec2(0.15, 0.6);
// But from a low eye that reading is shifted a long way: where the swell has drawn half a metre back from the
// reef's ridge, by four metres along the water from a wader's eye, and ten from a swimmer's. Let go over the
// half metre of depth above, on a floor that falls away, the reading stood still or ran backwards as the dot
// went forwards: the floor was drawn out into streaks along the water's edge, and beyond them the ridge was
// drawn a second time, as a strip afloat on the deep. So:
// The shift is let go by how thick the water is over the gentle floor (gentle-floor-picture.ts: the ground
// with its steep places filled in, over which the water's thickness never changes faster than
// GENTLE_FLOOR_FALLS), over as many metres of that as keep the reading moving forwards at half the dot's own
// pace or better: SHEET_LET_GO_BY_SHIFT times the shift (in metres along the water) times how fast that
// thickness can change (the gentle floor's fall, and the surface's own slope).
// But over no more than SHEET_LET_GO_OVER_AT_MOST metres of it, or a floor that lies a metre and more down
// everywhere, far from any sheet, would heave with the swell (the reef flat does, and the lagoon's shelf). And
// so the shift itself is no more than can be let go over that: SHEET_SHIFTED_AT_MOST metres along the water.
// (That holds the far sheets back from a low eye: wet rock under a sheet ten metres from a wader is read a
// metre or two from where it lies. It is little on the screen, so far off, and it does not tear.)
const float SHEET_LET_GO_BY_SHIFT = 3.0;
const float SHEET_LET_GO_OVER_AT_MOST = 1.0;
const float SHEET_SHIFTED_AT_MOST = SHEET_LET_GO_OVER_AT_MOST / (SHEET_LET_GO_BY_SHIFT * GENTLE_FLOOR_FALLS);
// Near the foot of the screen that reading would lie below the picture. It goes at most this share of the way there, which
// draws the sand out a little. (Past the edge the picture is turned back, and the sand was a row of chevrons; at twice this
// share and more, it was drawn out into upright strokes.)
const float READS_TOWARDS_EDGE = 0.25;
// A fresh wind breaks up what is seen through the water: so much more smeared, for each time the usual breeze.
const float SMEARED_IN_FRESH_WIND = 0.8;

// (Not for an eye under the water, for which no picture is drawn: what follows is then for nothing, and the
// view from below takes its place at the end. Every reading here names the copy of the picture it wants, so
// it may be made inside this branch.)
vec4 straightBehind = vec4(0.0, 0.0, 0.0, 1.0);
vec4 behind = straightBehind;
// (Nor over water so deep that nothing in it shows.)
#ifndef WATER_WITHOUT_FLOOR
if (uPictureDrawn > 0.5 && waterDepth < NOTHING_SHOWS_FROM && !isAllWhite) {
  vec2 onPicture = gl_FragCoord.xy * uDotOfPicture;
  // (the sand under a sheet of water that lies above or below the still sea: A_SHEET_ON_THE_SAND, above)
  // (How thick the water is as the gentle floor has it. Its picture has no smaller copies of itself, and may
  // be read here, inside a branch.)
  #ifdef WATER_HAS_GENTLE_FLOOR
  float overGentleFloor = min(waterDepth,
    vWaterPosition.y - texture2D(uGentleFloor, xz / GENTLE_FLOOR_SPAN + 0.5).r);
  #else
  float overGentleFloor = waterDepth;
  #endif
  if (overGentleFloor < A_SHEET_ON_THE_SAND.x + SHEET_LET_GO_OVER_AT_MOST) {
    // (measured from the level the raising takes the sea to lie at: the still sea's, but for a swimmer on a wave)
    float liftOverRaisingLevel = vWaterPosition.y - (cameraPosition.y - uEyeOverRaisingLevel);
    float drawnLowerInFull = clamp(liftOverRaisingLevel, -LOWERED_OUT_OF_SEA_WITHIN, LOWERED_OUT_OF_SEA_WITHIN)
      * raisedShareAtSurface(dot(toCamera.xz, toCamera.xz), uEyeOverRaisingLevel, bentLeavingSea(uRaisingShare));
    // How far along the water the reading would be shifted in full (the sand is drawn so much lower, or
    // higher, as seen from an eye so far off and so high over it), and what is kept of that:
    // SHEET_SHIFTED_AT_MOST, above.
    float shiftedInFull = abs(drawnLowerInFull) * length(toCamera.xz) / max(toCamera.y + drawnLowerInFull, 0.05);
    float shiftedBy = min(shiftedInFull, SHEET_SHIFTED_AT_MOST);
    float surfaceSlopes = sqrt(max(1.0 - waveNormal.y * waveNormal.y, 0.0)) / max(waveNormal.y, 0.3);
    float letGoOver = clamp(SHEET_LET_GO_BY_SHIFT * shiftedBy * (GENTLE_FLOOR_FALLS + surfaceSlopes),
      A_SHEET_ON_THE_SAND.y - A_SHEET_ON_THE_SAND.x, SHEET_LET_GO_OVER_AT_MOST);
    float drawnLower = drawnLowerInFull * (shiftedBy / max(shiftedInFull, 1e-4))
      * (1.0 - smoothstep(A_SHEET_ON_THE_SAND.x, A_SHEET_ON_THE_SAND.x + letGoOver, overGentleFloor));
    vec3 hereAsSeen = (viewMatrix * vec4(vWaterPosition, 1.0)).xyz;
    vec3 sandAsDrawn = hereAsSeen - viewMatrix[1].xyz * drawnLower;
    vec2 shift = (sandAsDrawn.xy / max(-sandAsDrawn.z, 0.05) - hereAsSeen.xy / max(-hereAsSeen.z, 0.05))
      * uPictureScale;
    // (and no further down than this share of the way to the picture's lower edge, where it is turned back on itself:
    // READS_TOWARDS_EDGE, above)
    onPicture += vec2(shift.x, max(shift.y, -READS_TOWARDS_EDGE * onPicture.y));
  }
  // (by the broad ripples, and by a share of the fine ones: BENDS, above)
  vec2 bendingSlope = largeRipples * max(ruffling, NEVER_QUITE_STILL) * BROAD_RIPPLES_BEND + wake.xy
    + smallRipplesSlope * uFineRipplesBend;
  vec3 slopeAsSeen = mat3(viewMatrix) * vec3(bendingSlope.x, 0.0, bendingSlope.y);
  vec2 bentAMetreDown = slopeAsSeen.xy * uPictureScale * (BENDS * uBendingShare / max(cameraDistance, 0.5));
  // A thing is moved by its own depth under the surface: the top of a coral head hardly at all, the sand at its
  // foot by more. So the picture is read twice: straight behind this spot, to find how deep what is there
  // lies, and then to one side by that depth. (Moved all alike, by the floor's depth, a head and the ground
  // round it shifted as one flat picture.)
  straightBehind = pictureAt(onPicture);
  // (past the smeared outline of anything that stands out of the sea: OUTLINE_SUSPECTED, above)
  if (depthHeld(straightBehind.a) < OUTLINE_SUSPECTED.x && waterDepth > OUTLINE_SUSPECTED.y) {
    vec2 aside = uDotOfPicture * OUTLINE_LOOKED_PAST;
    vec4 toTheRight = pictureAt(onPicture + vec2(aside.x, 0.0));
    vec4 toTheLeft = pictureAt(onPicture - vec2(aside.x, 0.0));
    vec4 above = pictureAt(onPicture + vec2(0.0, aside.y));
    vec4 below = pictureAt(onPicture - vec2(0.0, aside.y));
    if (toTheRight.a > straightBehind.a) straightBehind = toTheRight;
    if (toTheLeft.a > straightBehind.a) straightBehind = toTheLeft;
    if (above.a > straightBehind.a) straightBehind = above;
    if (below.a > straightBehind.a) straightBehind = below;
  }
  float itsDepth = clamp(depthHeld(straightBehind.a) + liftOverSea, 0.0, BENDS_NO_DEEPER_THAN);
  vec2 bentTo = onPicture + bentAMetreDown * itsDepth;
  behind = pictureAt(bentTo);
  // (A thing that stands out of the sea is not behind the water beside it: where the bent reading finds one,
  // the line is left unbent.)
  if (behind.a < 0.004) behind = straightBehind;

  // The ripples too fine to bend what is under them smear it (SMEARED_BY_FINE_RIPPLES, above): by a share of its
  // depth that grows as the eye looks less steeply down, as seen from as far off as the eye's line runs to it,
  // through the air and then the water. It is read from the picture's smaller copies, which are its softer
  // ones (SMEAR_COPYS_DOT, above).
  #ifdef WATER_PICTURE_HAS_SOFTER_COPIES
  float looksDown = clamp(towardsCamera.y, 0.02, 1.0);
  float goesDown = sqrt(1.0 - INTO_WATER * INTO_WATER * (1.0 - looksDown * looksDown));
  float smearedBy = (1.0 - INTO_WATER * looksDown / goesDown)
    * SMEARED_BY_FINE_RIPPLES * uSmearingShare * (min(ruffling, SMALL_RIPPLES_STEEPEST) + SMEARED_IN_FRESH_WIND * freshWind) * (1.0 - 0.65 * slick)
    * (1.0 - smoothstep(SMEARED_LOOKING_DOWN.x, SMEARED_LOOKING_DOWN.y, looksDown))
    * itsDepth / max(cameraDistance + itsDepth / goesDown, 0.5);
  // (No further than MOST_SMEARED_OVER dots of the picture: its smallest copies are a few dots each, and showed
  // as blocks of one colour, a head's pale top spread over the face of the wave in front of it. On a wave's steep
  // face as on flat water: left out there, the small corals behind a wave turned sharp as it stood up, and lay
  // across its face as a crackled band.)
  float dotsAcross = min(smearedBy
    * uPictureScale.x / uDotOfPicture.x * UNDER_WATER_PICTURE_SHARE, MOST_SMEARED_OVER);
  // (Only where there is a smear to read: these readings name their copy, and may be made in a branch.)
  if (dotsAcross > 1.0) {
    float copy = max(log2(dotsAcross * SMEAR_COPYS_DOT), 0.0);
    vec2 smearOnPicture = dotsAcross * uDotOfPicture / UNDER_WATER_PICTURE_SHARE;
    vec2 out1 = SMEAR_READ_OUT_AT * smearOnPicture;
    vec2 out2 = vec2(-SMEAR_READ_OUT_AT.y, SMEAR_READ_OUT_AT.x) * smearOnPicture;
    // (A softer copy has run together what stands out of the sea, whose depth is nought, with the floor round
    // it: a reading whose depth is shallower than the picture's own here, by a third and more, is left out,
    // or a rock's colour would spread over the water beside it and the beach's over the shallows.)
    float deepHere = 3.0 / max(behind.a, 0.02);
    vec4 read1 = texture2DLodEXT(uUnderWaterPicture, bentTo + out1, copy);
    vec4 read2 = texture2DLodEXT(uUnderWaterPicture, bentTo - out1, copy);
    vec4 read3 = texture2DLodEXT(uUnderWaterPicture, bentTo + out2, copy);
    vec4 read4 = texture2DLodEXT(uUnderWaterPicture, bentTo - out2, copy);
    vec4 smeared = 0.25 * (
      mix(read1, behind, clamp((behind.a - read1.a) * deepHere, 0.0, 1.0))
      + mix(read2, behind, clamp((behind.a - read2.a) * deepHere, 0.0, 1.0))
      + mix(read3, behind, clamp((behind.a - read3.a) * deepHere, 0.0, 1.0))
      + mix(read4, behind, clamp((behind.a - read4.a) * deepHere, 0.0, 1.0)));
    // (Nor is anything smeared that lies in less than a hand's breadth of water: a head whose top a trough of
    // the waves had bared showed as a block of the softer copy's dots. And the smear comes in over its first
    // dot's width: a smear narrower than a dot is the picture as it is.)
    behind = mix(behind, smeared, smoothstep(0.02, 0.06, behind.a) * smoothstep(1.0, 2.0, dotsAcross));
  }
  #endif
}
#endif
// (how far under the still sea the thing behind this spot lies)
float depthBehind = depthHeld(behind.a);
// Land the sea never reaches is not in the picture (sea-reach.ts), and where the picture holds nothing it
// reads as the deepest water. A sheet of the sea is drawn a little towards the eye (water-materials.ts),
// which from high up and far off comes to metres: it then lay on the screen over the land behind the beach
// and drew the deep there, a dark blue band along the back of every beach. Where the floor under a spot
// stands that far out of the still sea and yet the picture has deep water behind it, the spot is not the
// sea's to draw. (Only the lagoon's band is drawn so near the sand and so far towards the eye.)
#ifdef WATER_IS_DRAWN_OVER_LAND
if (hasFloor > 0.5 && depthRound - liftOverSea < -LAND_NOT_IN_PICTURE_ABOVE && depthBehind > DEEP_OVER_LAND) {
  discard;
}
#endif
