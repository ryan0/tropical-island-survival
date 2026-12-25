// A broken wave run on as a bore: where it is white and how thick. (What its white looks like is white-water.glsl's.)
//
// A bore is vMainBore or vOtherBore: how white the wave is here, 0 to 1; how many metres behind its crest this is; how high
// it stands, in metres; and how many metres along the reef its crest is.

// Its foot lies so many times its height ahead of its crest, but within these (metres); and it is heaped as far behind the
// crest as between these, or so many times as far, on a low one and on one a metre high; from there the foam lies on the
// water.
const float BORE_FOOT = 2.1;
const vec2 BORE_FOOT_WITHIN = vec2(0.6, 1.9);
const vec2 BORE_HEAPED_TO = vec2(0.2, 1.8);
const vec2 BORE_HEAPED_BY = vec2(0.8, 2.0);
// It is white nowhere further ahead of its crest than the first of these, nor further behind it than the second (m): its foot
// (BORE_FOOT_WITHIN) or its heap (BORE_HEAPED_TO by BORE_HEAPED_BY), with the most that its lumps (half of BORE_BULGES and of
// BORE_FROTH_BULGES) and its unevenness (half of BORE_UNEVEN before, 1 behind) can add.
const vec2 BORE_REACHES = vec2(-3.6, 5.4);
// (a small wave leaves little white behind its crest: so much of that)
const float SMALL_BORE_THINNER = 0.35;
// (and what makes a big one thick here and thin there is metres: a small one was a slug, two metres of white on a wave a
// hand high)
const float SMALL_BORE_NARROWER = 0.35;
// (and its white reaches so much less far down its front: from above, a wave of the wind's was a bar two metres wide)
const float SMALL_BORE_FOOT_NEARER = 0.7;
// (and it whitens along its crest by degrees, in flecks before it is whole, from a thread: turned white as quickly as a
// big one, it ended in a block)
const float SMALL_BORE_WHITE_AT = 0.85;
const float SMALL_BORE_STARTS_NARROW = 0.08;
// It is white where the wave model says the wave is so much so, a line this much as wide as it will be, and is at its
// full width where the wave is as white as the last of these. (White at its full width from the first, a bore ended along
// its crest as bluntly as a sausage.)
const vec2 BORE_WHITE_FROM = vec2(0.20, 0.42);
const vec2 BORE_SPREADS = vec2(0.30, 0.95);
const float BORE_STARTS_NARROW = 0.28;
// Within so many metres of the beach a bore is a wave on the shore: all of one at the first, none at the second.
const vec2 ON_THE_SHORE = vec2(16.0, 40.0);
// There, one lower than the second of these (metres) is torn, showing the water through it: SHORE_WAVE_GAPS.
const vec2 SHORE_WAVE_TORN = vec2(0.35, 0.80);
// (Out on the reef only one lower than the second of these: there it is what is left of a big wave, and full of air. Torn
// as a shore wave of its height is, its front was a pane of glass with holes in it.)
const vec2 REEF_WAVE_TORN = vec2(0.12, 0.42);
// It is thick here and thin some metres on: by so much, in stretches so many to the full turn.
const float BORE_UNEVEN = 1.7;
const float BORE_UNEVEN_ROUND = 330.0 / FULL_TURN;
// How far the lumps in its edges may move them (metres), for telling where it may be white before they are known.
const float BORE_EDGES_MOVE = 1.2;

#ifdef WATER_STANDS_STEEP
// (1 on the shore, 0 out on the reef)
float ofShore(float metresOffBeach) {
  return 1.0 - smoothstep(ON_THE_SHORE.x, ON_THE_SHORE.y, metresOffBeach);
}
// (0 for a bore as low as a small wave's on the shore, 1 for one as high as the reef's)
float boreIsLarge(vec4 bore) { return smoothstep(SHORE_WAVE_TORN.x, SHORE_WAVE_TORN.y, bore.z); }
// (0 for one so low that its white is torn, 1 for one whose white is whole)
float boreHoldsTogether(vec4 bore, float metresOffBeach) {
  return mix(smoothstep(REEF_WAVE_TORN.x, REEF_WAVE_TORN.y, bore.z), boreIsLarge(bore), ofShore(metresOffBeach));
}
// How far a bore's crest has turned white, 0 to 1.
float boreHasWhitened(vec4 bore, float by) {
  float whole = mix(SMALL_BORE_WHITE_AT, BORE_WHITE_FROM.y, boreIsLarge(bore));
  return smoothstep(BORE_WHITE_FROM.x, whole, bore.x + by);
}
// (It starts as a line along the crest and spreads from there, down the front and back.)
float boreHasSpread(vec4 bore) {
  return mix(mix(SMALL_BORE_STARTS_NARROW, BORE_STARTS_NARROW, boreIsLarge(bore)), 1.0, smoothstep(BORE_SPREADS.x, BORE_SPREADS.y, bore.x));
}
// How far ahead of its crest its foot lies, and how far behind it is heaped, in metres.
float boreFootAhead(vec4 bore) {
  return clamp(BORE_FOOT * bore.z, BORE_FOOT_WITHIN.x, BORE_FOOT_WITHIN.y) * boreHasSpread(bore)
    * mix(SMALL_BORE_FOOT_NEARER, 1.0, boreIsLarge(bore));
}
float boreHeapedBehind(vec4 bore) {
  float whole = mix(BORE_HEAPED_BY.x, BORE_HEAPED_BY.y, smoothstep(0.3, 1.0, bore.z))
    * mix(SMALL_BORE_THINNER, 1.0, boreIsLarge(bore));
  return whole * max(boreHasSpread(bore), 0.15);
}
// How white a bore is at this point, 0 to 1. bulge, thick: how far the lumps in its edges move them, in metres, and how
// thick it is here for a bore of its size. (As it spreads, so do the lumps in its edges.)
float whiteOfBore(vec4 bore, float bulge, float thick) {
  float spread = boreHasSpread(bore);
  float bulged = bulge * spread;
  float uneven = thick * spread;
  return boreHasWhitened(bore, 0.4 * bulged + 0.6 * uneven)
    * smoothstep(0.16, 0.34, bore.x)
    * smoothstep(-0.05, 0.10, bore.y + boreFootAhead(bore) + bulged + BORE_UNEVEN * uneven)
    * (1.0 - smoothstep(BORE_HEAPED_TO.x, BORE_HEAPED_TO.y, (bore.y - bulged - 2.0 * uneven) / boreHeapedBehind(bore)));
}
// How thick a bore is here for one of its size, -0.5 to 0.5. direction: of its crest's nearest place, from the centre.
float thicknessOfBore(vec4 bore, float direction) {
  return (noise(vec2(direction * BORE_UNEVEN_ROUND, 0.31 * bore.y + 7.3)) - 0.5)
    * mix(SMALL_BORE_NARROWER, 1.0, boreIsLarge(bore));
}
// Whether any of its white can lie here, whatever its lumps: all that whiteOfBore multiplies is nought elsewhere. (It was
// once asked only whether the wave had broken, and the whole stretch behind it was worked out for nothing: a tenth of a
// frame.)
bool reachesBore(vec4 bore) {
  return bore.x > 0.16 && bore.y > BORE_REACHES.x && bore.y < BORE_REACHES.y;
}
// How far this point counts as ahead of a bore's crest, 0 to 1. here: 0 where no bore runs, to 1.
float aheadOfBore(vec4 bore, float here) {
  return (1.0 - smoothstep(-0.6, 0.4, bore.y)) * here * smoothstep(0.02, 0.22, bore.x);
}
// About how white it is, not knowing its lumps, which move its edges by up to so much.
float mayBeWhite(vec4 bore, float thick) {
  float uneven = thick * boreHasSpread(bore);
  float within = min(bore.y + boreFootAhead(bore) + BORE_UNEVEN * uneven,
    BORE_HEAPED_TO.y * boreHeapedBehind(bore) - bore.y + 2.0 * uneven);
  return boreHasWhitened(bore, 0.6 * uneven)
    * smoothstep(-BORE_EDGES_MOVE, BORE_EDGES_MOVE, within);
}
#endif
