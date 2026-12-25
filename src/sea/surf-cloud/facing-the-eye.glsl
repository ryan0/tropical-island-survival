// The puff as a card that faces the eye, drawn out along the crest: this corner of it on the screen.
//
// Goes by placed.glsl and the puff's own numbers. Sets gl_Position; isThrown, whether it is a jet of the burst; mirrored
// and turnedBy, which way about its picture is; and fromMiddle, where the corner lies from its middle.

// The froth is so many times as wide as high, and on the shore so many times wider again; and so is the mist: a veil along
// the crest.
const float FROTH_WIDE = 2.6;
const float SHORE_FROTH_WIDER = 1.25;
const float MIST_WIDE = 3.4;
// On a low bore they are no narrower than this many metres either side, or there would be gaps between them.
const vec2 ROLLERS_WIDE_AT_LEAST = vec2(0.75, 0.40);
// The few that are drawn far off are so much lower and so many times as wide, from most of them to one here and there
// (ROLLERS_FAR, placed.glsl).
const vec2 FAR_ROLLERS_LOW = vec2(0.50, 0.95);
const vec2 FAR_ROLLERS_WIDE = vec2(5.0, 2.4);
// So many of the burst's puffs are thrown up from a point at their foot. (Nearly all: a billow over the crest, with the sky
// behind it, was a round dome.)
const float BURST_IS_THROWN = 0.9;
// Those are jets: so many times as wide as high.
const float JETS_WIDE = 0.62;
// The most a puff is turned either way: its picture has the light in it, and light comes from above.
const float PUFFS_TURN = 0.45;

// (one that cannot be seen is drawn as a point, which costs nothing)
float size = radius * mix(1.0, mix(FAR_ROLLERS_LOW.x, FAR_ROLLERS_LOW.y, ownFar), farRoller) * step(0.004, thick);
vec4 inView = viewMatrix * vec4(middle, 1.0);
// (no two alike: each is turned a little its own way, and half of them are drawn the other way about)
// (A roller's puff is another at each life. A burst's has but the one: it changed its picture in the air.)
float ownKind = ownNumber(mix(ownNow, own, isBurst), 8.0);
float isThrown = isBurst * (1.0 - isMist) * step(ownKind, BURST_IS_THROWN);
float turned = (ownNumber(own, 9.0) - 0.5) * 2.0 * PUFFS_TURN;
float mirrored = ownNumber(own, 10.0) < 0.5 ? -1.0 : 1.0;
vec2 turnedBy = vec2(cos(turned), sin(turned));
vec2 corner = vec2(aPuff.x * turnedBy.x - aPuff.y * turnedBy.y, aPuff.x * turnedBy.y + aPuff.y * turnedBy.x);
float wideByKind = radius
  * mix(mix(1.0, MIST_WIDE, isMist), FROTH_WIDE * mix(1.0, SHORE_FROTH_WIDER, onShore), isFroth)
  * mix(1.0, JETS_WIDE, isThrown);
float wideAtLeast = (1.0 - isBurst) * (1.0 - isFroth) * ofBreak(ROLLERS_WIDE_AT_LEAST, onShore)
  * (0.7 + 0.6 * ownNumber(own, 11.0));
float wide = max(wideByKind, wideAtLeast)
  * mix(1.0, mix(FAR_ROLLERS_WIDE.x, FAR_ROLLERS_WIDE.y, ownFar), farRoller) * step(0.004, thick);
// (It is wide along the crest, whichever way that runs on the screen. Drawn out level, a low bore that came towards the
// eye, or was seen from above, was combed across with long white strokes. And it is drawn out away from the eye as well as
// across the view: by the two ways across it alone, mist over a crest that ran off into the distance stood up out of the
// sea in slanting rows of drops, the more so the further down the eye looked.)
vec3 crestInView = (viewMatrix * vec4(along.x, 0.0, along.y, 0.0)).xyz;
float crestSeen = length(crestInView.xy);
vec2 crestOnScreen = crestSeen > 0.05 ? crestInView.xy / crestSeen : vec2(1.0, 0.0);
float drawnOutBy = dot(crestOnScreen, corner) * (wide - size);
vec2 fromMiddle = corner * size + crestInView.xy * drawnOutBy;
inView.xyz += vec3(fromMiddle, crestInView.z * drawnOutBy);
gl_Position = projectionMatrix * inView;
// Drawn over the water it lies on: its depth is tested as if it stood its own radius nearer the eye. (And nearer still
// by the wave's height; but the mist lies behind the crest, and shows over it, not through it.)
float depthAsNearer = min(inView.z + size + 0.95 * waveHeight * step(1e-4, size) * (1.0 - isMist), -0.1);
vec4 nearer = projectionMatrix * vec4(inView.xy, depthAsNearer, 1.0);
gl_Position.z = mix(gl_Position.z, nearer.z / max(nearer.w, 0.1) * gl_Position.w, step(1.0, gl_Position.w));
