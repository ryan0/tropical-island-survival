// The colour of old reef rock, the pavement's and a dead coral's alike, from the sea bed's picture
// (world/sea-bed/sea-bed-picture.ts): for the ground's shader and the corals'.

// What covers it, along the ramp the picture is painted in: thick turf algae; what lives on it, between two colours
// from place to place; old rock under a thin fuzz; the pink crust of coralline algae; and what is clean and pale, a
// fresh bite or a dead white piece.
const vec3 THICK_TURF = vec3(0.24, 0.19, 0.115);
const vec3 BROWN_CORAL = vec3(0.41, 0.30, 0.17);
const vec3 OLIVE_CORAL = vec3(0.27, 0.27, 0.15);
const vec3 OLD_REEF_ROCK = vec3(0.49, 0.435, 0.36);
const vec3 PINK_CRUST = vec3(0.71, 0.54, 0.555);
const vec3 CLEAN_AND_PALE = vec3(0.76, 0.73, 0.68);
// The picture's light and dark is multiplied in as the first plus the second times it.
const vec2 ROCK_SHADE = vec2(0.45, 1.1);

// `kind` is how far along the ramp, 0 to 1; `olive` which of the two colours lives there; `shade` the picture's light
// and dark.
vec3 reefRock(float kind, float olive, float shade) {
  float along = clamp(kind, 0.0, 1.0) * 4.0;
  vec3 rock = mix(THICK_TURF, mix(BROWN_CORAL, OLIVE_CORAL, olive), min(along, 1.0));
  rock = mix(rock, OLD_REEF_ROCK, clamp(along - 1.0, 0.0, 1.0));
  rock = mix(rock, PINK_CRUST, clamp(along - 2.0, 0.0, 1.0));
  rock = mix(rock, CLEAN_AND_PALE, clamp(along - 3.0, 0.0, 1.0));
  return rock * (ROCK_SHADE.x + ROCK_SHADE.y * shade);
}
