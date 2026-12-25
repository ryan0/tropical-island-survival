// The dots that are not this sheet's to draw, or that nothing can be seen of. Comes first, so that nothing is worked out
// for them.

// The breaker's strip and the sea's own mesh overlap by the first of these, in metres, so that no crack shows between them;
// and by the second far from the eye, where the sea's triangles are wide and cut the corners of a strip that bends: growing
// between so many metres.
const vec2 STRIPS_OVERLAP = vec2(1.4, 6.0);
const vec2 OVERLAP_GROWS = vec2(25.0, 110.0);
// Where the ground stands so many metres over the water's surface it hides it. (More than the ground's triangles may lie
// below the picture of its height.)
const float LAND_COVERS_FROM = 0.35;

// (Where the breaker's strip ends and the sea's own mesh takes over.)
#ifdef WATER_IS_BREAKER
if (!isOnOneCrest(vStrip)) discard;
#endif
#ifdef WATER_LEAVES_STRIP_BY_DOT
float stripsOverlap = mix(STRIPS_OVERLAP.x, STRIPS_OVERLAP.y,
  smoothstep(OVERLAP_GROWS.x, OVERLAP_GROWS.y, distance(cameraPosition, vWaterPosition)));
if (vStrip > stripsOverlap) discard;
#endif
// (Both meshes reach metres up the beach, under the sand, which is drawn after them and covers them. To an eye on the
// beach that is half the screen: all of it was coloured, and not a dot of it seen. They are given the colour the screen
// is cleared to, for core/onto-the-screen.ts says where a thread of that can show, and are not left out by "discard": water.vert.glsl
// says what that costs, at LEFT_OUT_FROM. But a shader that leaves out dots in any case leaves out these: from high up
// the card tells depths apart only to a hand or two, and the mesh showed through the dry sand in specks.)
#ifdef WATER_STANDS_STEEP
if (groundHeightAt(vWaterPosition.xz) > vWaterPosition.y + LAND_COVERS_FROM) {
  #if defined(WATER_LEAVES_STRIP_BY_DOT) || defined(WATER_IS_BREAKER)
  discard;
  #else
  gl_FragColor = vec4(uSkyHorizon * CLEARED_TO_OF_HORIZON, 1.0);
  return;
  #endif
}
#endif
// (WATER_BARE: a debug switch draws the wave mesh in one colour and works out nothing more, to see what all of
// its colouring costs.)
#ifdef WATER_BARE
gl_FragColor = vec4(PLAIN_WATER, 0.95);
return;
#endif
