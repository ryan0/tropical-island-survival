// How the sea's colouring reads its pictures: what is under the sea, the sky, the ground's height, the detail texture.

// The picture of what is under the sea, read at its own dots, whatever softer copies of itself it keeps. (A
// reading that takes its copy from how its place changes across the screen may not be made inside a branch,
// and these are: docs/DEVICE_NOTES.md.)
vec4 pictureAt(vec2 place) {
  #ifdef WATER_PICTURE_HAS_SOFTER_COPIES
  return texture2DLodEXT(uUnderWaterPicture, place, 0.0);
  #else
  return texture2D(uUnderWaterPicture, place);
  #endif
}

// Where in the sky's pictures a way up into the sky lies (sky.frag.glsl), to a quarter of a dot, by a few terms of the two
// arcs: every dot of the sea asks, and the card's own atan and asin were a hundredth of a frame.
vec2 onSkyPicture(vec3 way) {
  vec2 level = abs(way.xz);
  float slant = min(level.x, level.y) / max(max(level.x, level.y), 1e-4);
  float squared = slant * slant;
  float turned = slant * (0.159155 + squared * (-0.0521 + squared * (0.02536 - 0.0074 * squared)));
  turned = level.y > level.x ? 0.25 - turned : turned;
  turned = way.x < 0.0 ? 0.5 - turned : turned;
  float fromStraightUp = 2.0 * sqrt(max(1.0 - way.y, 0.0))
    * (1.0 + way.y * (-0.13504 + way.y * (0.04728 - 0.01192 * way.y)));
  return vec2(0.5 + (way.z < 0.0 ? -turned : turned), sqrt(2.25 - fromStraightUp) - 0.5);
}

// The ground's height at p (x, z), in metres above the still sea: the island's formula, or, with
// WATER_FLOOR_FROM_PICTURE, a reading of the picture made from it. (On the phone the formula, worked out for
// every dot of water, is the dearest arithmetic in all this colouring, and a reading costs next to nothing. The
// picture has no mipmaps, so it may be read inside a branch.)
float groundHeightAt(vec2 p) {
  #ifdef WATER_FLOOR_FROM_PICTURE
  return texture2D(uFloorHeight, p / FLOOR_HEIGHT_SPAN + 0.5).r;
  #else
  return hgt(p.x, p.y);
  #endif
}

// Foam round the biggest things standing in the surf: 1 at a rock's edge, fading out over half a metre and more (more
// round a bigger rock). The same picture has how near they are beside the ground's height (surf-obstacles.ts).
float foamRoundObstacles(vec2 p) {
  #ifdef WATER_FLOOR_FROM_PICTURE
  return smoothstep(0.0, 1.0, texture2D(uFloorHeight, p / FLOOR_HEIGHT_SPAN + 0.5).g);
  #else
  return 0.0;
  #endif
}

// The detail texture read inside a branch: with the steps by which the place changes from one dot of the screen to the next,
// which must be worked out before the branch (docs/DEVICE_NOTES.md).
vec4 detailAt(vec2 place, vec2 stepX, vec2 stepY) {
  return texture2DGradEXT(uDetail, place, stepX, stepY);
}
