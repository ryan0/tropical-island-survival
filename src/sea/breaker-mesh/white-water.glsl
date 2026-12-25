// The white water on it, for the shader that colours it: this wave's bore, the other swell's, and the piled white mass.
//
// Goes by on-the-sea.glsl and billowing.glsl. Sets vMainBore, vOtherBore and vWhiteMass.

float upTheSea = partWay < FRONT_LIES.y ? clamp(1.0 - (crestLevel - seaLevelHere) / waveHeight, 0.0, 1.0) : 1.0;
// (the rows of the heap go out from the crest the way the wave heads, and are one with it in direction)
float heapAlongReef = dot(rest.xz - placed.xz, along);
// (While its heap stands this wave is no bore as well: it had a second foot, a white blade ahead of the first. The wave
// before it may be one, and the other swell's.)
float isThisWave = 1.0 - smoothstep(1.0, 2.0, abs(behindBoresCrest(sea.z) + ahead));
vec2 heights = heightsOfBoth(sea.y);
vMainBore = vec4(boreIsWhite(sea.z) * (1.0 - max(heapStands, stoodUp) * isThisWave), byCrest.x, heights.x,
  mix(byCrest.y, heapAlongReef, byHeap));
vec2 byOtherCrest = squareToCrest(behindBoresCrest(sea.w),
  vec2(behindBoresCrest(seaOutwards.w), behindBoresCrest(seaAlong.w)), SLOPE_STEP, vec2(0.0, 1.0));
// (Nor is the other swell's drawn on this one's front: its white was a square patch there.)
vOtherBore = vec4(boreIsWhite(sea.w) * (1.0 - ofFront), byOtherCrest.x, heights.y, byOtherCrest.y);
vWhiteMass = vec3(billowing, alongTheSection, mix(upTheSea, upTheFront, ofFront));
