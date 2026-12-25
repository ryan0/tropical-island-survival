// The falling lip: whether the eye looks at its underside, and how the pictures its strands are drawn from are laid out along
// it. (Its look is lip.glsl's, beside this folder.)

// Water whose normal points up by less than this may be the underside of a lip.
const float UNDERSIDE_HANGS_OVER = 0.3;

// Whether the eye sees the water here from below, inside a lip. (The back of a steep wave close by may face away from the
// eye too, by its normal, where its triangles do not. It is seen edge on: taken for an underside, it was a flat plate of
// bright water.)
bool isUndersideOfLip(vec3 surfaceNormal, vec3 towardsCamera) {
  return surfaceNormal.y < UNDERSIDE_HANGS_OVER && dot(surfaceNormal, towardsCamera) < 0.0;
}

#ifdef WATER_IS_BREAKER
// The detail texture and the billows laid out along the falling lip. onLip: the direction from the centre, metres from the
// lip's tip, and how far its threads are drawn out; `across` and `down` say what each of the three counts for on the picture.
vec2 laidOnLip(vec3 onLip, vec3 across, vec3 down) {
  return vec2(dot(onLip, across), dot(onLip, down));
}
vec4 detailOnLip(vec3 onLip, vec3 stepX, vec3 stepY, vec3 across, vec3 down, float from) {
  return texture2DGradEXT(uDetail, laidOnLip(onLip, across, down) + vec2(0.0, from),
    laidOnLip(stepX, across, down), laidOnLip(stepY, across, down));
}
vec4 billowsOnLip(vec3 onLip, vec3 stepX, vec3 stepY, vec3 across, vec3 down, float from) {
  return texture2DGradEXT(uBillows, laidOnLip(onLip, across, down) + vec2(0.0, from),
    laidOnLip(stepX, across, down), laidOnLip(stepY, across, down));
}
#endif
