// How white the water is: the foam being made on it.
//
// Goes by billowing.glsl and the lip's place. Sets vWaveState; and draws outAlongLip further out where the lip's underside
// comes through.

// The lip's very edge is so white as soon as it is thrown.
const float LIP_EDGE_WHITE = 0.62;
// A high wind from behind a wave whitens its lip sooner, by this share of its fall.
const float LIP_BLOWN_WHITE = 0.9;
// The hollow closes between these moments of the wave's own clock.
const vec2 HOLLOW_CLOSES = vec2(0.88, 0.98);
// Its underside is drawn then as the sheet is this far out along it, 0 to 1.
const float UNDERSIDE_AS_SHEET = 0.55;

// The lip whitens as it falls, from its tip back towards the crest: its edge breaks up, while by the crest it
// is a clear sheet until it lands. Once it has landed the white spreads from where it landed: the front of the mass
// is white at once, its rear and the wave's crest behind it a little later, as the wave falls in.
// (As the hollow closes the lip's underside comes out through the sheet before it. It is drawn as that sheet is by
// then: clear, as it is nearer the crest, it was a green flap there.)
float comesThrough = clear * onLip * step(partWay, LIP_TIP) * smoothstep(HOLLOW_CLOSES.x, HOLLOW_CLOSES.y, crestStage);
outAlongLip = max(outAlongLip, UNDERSIDE_AS_SHEET * comesThrough);
// (sooner where the wind blows it down)
float blownDown = LIP_BLOWN_WHITE * max(windWith(heading), 0.0);
float lipWhitens = onLip * smoothstep(0.32, 0.92, lipFall * (0.62 + 0.56 * outAlongLip + blownDown));
float edgeWhitens = LIP_EDGE_WHITE * onLip * smoothstep(0.02, 0.22, lipFall) * smoothstep(0.55, 0.9, outAlongLip);
lipWhitens = max(lipWhitens, edgeWhitens) * throws;
float behindTheTip = clamp((partWay - LIP_TIP) / (FRONT_LIES.y - LIP_TIP), 0.0, 1.0);
float massWhitens = smoothstep(1.0 + 0.2 * behindTheTip, SHAPE_BURST_FORMED_BY + 0.35 * behindTheTip, crestStage);
float whitens = mix(whiteHere, massWhitens * ofSplash, clear);
// (The wave model whitens the whole front as the lip lands. But the wall of the tube behind that lip is clear water until
// the splash fills it: it was a pale grey plate.)
float foamReaches = mix(1.0, whitens, stoodUp * step(partWay, FRONT_LIES.y));
float foam = max(max(lipWhitens, whitens) * ofFront, foamBeingMade(sea.y) * foamReaches);
vWaveState = vec4(foam, shore.y, height - chop.x, chop.x / chopsTypicalHeight(vec4(1.0), vec4(1.0)));
