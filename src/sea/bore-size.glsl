// How far the white of a broken wave run on as a bore reaches, and how low a bore is torn: the sea's colouring draws that
// white (water-colour/functions/bores.glsl), and the cloud's puffs stand on it (surf-cloud/rollers-puff.glsl).

// Its foot lies so many times its height ahead of its crest, but within these (metres).
const float BORE_FOOT = 2.1;
const vec2 BORE_FOOT_WITHIN = vec2(0.6, 1.9);
// (on a small one so much less far: from above, a wave of the wind's was a bar two metres wide)
const float SMALL_BORE_FOOT_NEARER = 0.7;
// Its white is a line at first, this much as wide as it will be, and widens as the wave turns white from the first of these to
// the second. (White at its full width from the first, a bore ended along its crest as bluntly as a sausage.)
const float BORE_STARTS_NARROW = 0.28;
const vec2 BORE_SPREADS = vec2(0.30, 0.95);
// On the shore, one lower than the second of these (metres) is torn, showing the water through it, and one as low as the
// first is so all over.
const vec2 SHORE_WAVE_TORN = vec2(0.35, 0.80);
// (Out on the reef only one lower than the second of these: there it is what is left of a big wave, and full of air. Torn
// as a shore wave of its height is, its front was a pane of glass with holes in it.)
const vec2 REEF_WAVE_TORN = vec2(0.12, 0.42);
