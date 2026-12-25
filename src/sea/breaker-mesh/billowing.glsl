// The billows of white water: on the mass a landed lip throws up, and on the front and the top of all white water. They
// push the surface out.
//
// Goes by on-the-sea.glsl and on-the-front.glsl. Moves p and height. Sets billowing, how far this is billowing white water;
// alongTheSection, where on the picture of billows; whiteHere, how white the front is; upTheFront and ofSplash; heapStands
// and byHeap, how far the wave's white is a heap of its own here and not a bore; and byCrest, the place by the bore's
// crest.

// White water is white from the row after the front's foot (WHITE_LEAVES_OVER, on-the-sea.glsl), so between these beyond it:
// a row that lay half on the sea was a pale ledge there.
const vec2 WHITE_FROM = vec2(0.010, 0.027);
// So near its foot, as a share of the strip, its billows only stand out, and as they lie from the second.
const vec2 BILLOWS_DRAW_IN_FROM = vec2(0.05, 0.30);

float upTheFront = clamp(onFront.y, 0.0, 1.0);
float ofSplash = inTheSplash(frontAhead, crestStage, heaviness);
float whiteHere = whiteOnFront(crestStage, partWay, upTheFront, ofSplash, heaviness);
float ofMass = ofFront * max(landed, rollerIsWhite(crestStage, partWay, heaviness) * (1.0 - clear));
float overItsBack = smoothstep(0.80, 0.93, partWay);
float onHeap = isHeld * mix(smoothstep(FRONT_LIES.x, FRONT_LIES.x + LEAVES_OVER, partWay),
  smoothstep(FRONT_LIES.x + WHITE_FROM.x, FRONT_LIES.x + WHITE_FROM.y, partWay), landed) * (1.0 - overItsBack);
// (While the white goes down a soft wave's face, that is all the white it has: by the wave model's reckoning its foot
// was white water already.)
float rollsDown = stoodUp * (1.0 - clear);
float heapStands = isHeld * max(min(brokenAt(crestStage), levels.z), rollsDown)
  * smoothstep(0.30, 0.55, waveHeight * mix(1.0, SHORE_WAVE_SMALLER, onShore));
float ofWhiteWater = onHeap * heapStands;
// (Only what is white already stands out: the clear water still at the crest was smooth hills.)
float billowing = max(ofMass, ofWhiteWater) * whiteHere;
// (metres along the crest, and along the cross-section from the crest: down its front, and out over its back)
// (Off the heap, and once it is let go, the white water is a bore's, and is measured as one: so does the sea's mesh.
// At the heap's foot, where neither is white, the one measure gives way to the other at once: blended there, they
// folded the pattern into arcs.)
float byHeap = isHeld * step(FRONT_LIES.x, partWay) * (1.0 - overItsBack);
// (As far as it has sunk back to the sea's own surface its rows lie as they do there, and so are its metres: or they
// drew the froth out down its front as it sank, into icicles. How far they lie below the crest counts too: the front of
// a low bore is all but upright, and by the metres ahead alone its foot was one row of the picture drawn down it, a comb.
// For the same reason the rows where a standing front passes into the sea before it are as much further along as they
// have come out and down from the front's own place.)
float leavesFront = stoodUp * (1.0 - smoothstep(FRONT_LIES.x, FRONT_LIES.x + leavesOver, partWay));
float beyondFront = leavesFront * (max(ahead - onFront.x * waveHeight, 0.0) + max(frontLevel - seaLevelHere, 0.0));
float alongHeap = -(partWay < FRONT_LIES.y
  ? mix(ahead + max(crestLevel - seaLevelHere, 0.0), onFront.w * waveHeight, stoodUp) + beyondFront
  : ahead);
vec2 byCrest = squareToCrest(behindBoresCrest(sea.z),
  vec2(behindBoresCrest(seaOutwards.z), behindBoresCrest(seaAlong.z)), SLOPE_STEP, vec2(0.0, 1.0));
// (The billows go a whole number of times round the atoll, and so lie closer on the shore, nearer to its centre than
// where the waves break: they lie as much closer the other way.)
float alongTheSection = mix(boreAlongSection(byCrest.x), alongHeap, byHeap)
  * mix(1.0, BILLOWS_TRUE_AT / crestPlace.x, onShore);
// (Near its foot a billow only stands out: where one drew the front in, the foot was left before it as a ledge.)
float standOut = billowsStandOut(th, alongTheSection, heaviness, onShore);
standOut = mix(max(standOut, 0.0), standOut,
  smoothstep(FRONT_LIES.x + BILLOWS_DRAW_IN_FROM.x, FRONT_LIES.x + BILLOWS_DRAW_IN_FROM.y, partWay));
float outBy = billowing * standOut * waveHeight;
p += heading * outOfSection.x * outBy;
height += outOfSection.y * outBy;
