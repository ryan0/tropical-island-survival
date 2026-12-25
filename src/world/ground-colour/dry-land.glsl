// Dry land, and the beach above the waterline. The ground of an atoll's islet is coral sand and gravel from shore to
// shore: there is no lawn, and of soil only patches where the trees' litter has rotted longest. What changes, going in
// from the beach, is what lies on it: stones thrown up by storms, the litter of the trees, and the low plants that creep
// over it. Each is a picture of the real thing (ground-tiles.ts), laid as thickly as this spot calls for: by how far
// inland it is, by the turf's broad patterns (where it is lush, where dried out, how the edges wander), and by what
// stands over it (the map of the trees: litter under a crown, creepers at a shrub's foot).
//
// Goes by what the parts before it set, and sets diffuseColor. The parts it includes lay things on ground, each over the
// last, and each takes away the relief of the sand it covers (sunOnSlopes).

// The land's cover comes in between these heights of the plants' wandering edge (m).
const vec2 INLAND_BETWEEN = vec2(1.74, 1.84);
// The sand's colour is multiplied by these. Inland it is a shade greyer than the beach's, for the dust of old leaves (any
// greyer it is concrete: docs/ROADMAP_HISTORY.md, "concrete"); in deep shade, where what falls rots where it lies, it and the
// litter are darker and browner; and where several crowns close overhead, years of leaves deep, what shows between them
// is stained by them. (As clean as the open sand, it was cut-outs of white paper on a brown carpet. Not under a palm by
// itself, where the photographs have white sand among the fronds.)
const vec3 GROVE_SAND = vec3(0.955, 0.95, 0.94);
const vec3 DEEP_SHADE_STAIN = vec3(0.80, 0.76, 0.70);
const vec3 SAND_AMONG_LITTER = vec3(0.72, 0.665, 0.59);
const vec2 CROWNS_CLOSE = vec2(0.45, 0.95);
const vec3 UNDER_A_SHRUB = vec3(0.46, 0.47, 0.45);

// Soil: sand that litter has turned to a dark crumb of humus (measured on the humus-stained sand at Fakarava: a fifth to
// two fifths as light as the clean sand beside it, and nearly grey). It gathers by how much of a crown is overhead, how
// deep the shade is and how lush the ground (the three shares), and comes in between two values of their sum with the
// land's patchiness, so that it lies in patches a few steps across and most of the islet has none.
const vec3 SOIL = vec3(0.27, 0.24, 0.20);
const vec3 SOIL_GATHERS = vec3(0.3, 0.4, 0.3);
const vec2 SOIL_BETWEEN = vec2(0.45, 0.8);
// (And from where to where in what makes it there may be any: gathered by the broad pattern alone, on clean sand with
// nothing over it to shed a leaf, it was a puddle.)
const vec2 SOIL_NEEDS = vec2(0.12, 0.26);

// A path is sand trodden smooth and clean, a little paler than the grove's, whose colour is multiplied by this on it; and
// trodden unevenly, pale where feet have it clean and greyer where dust and grit gather, by so much either way.
const vec3 PATH_SAND = vec3(1.04, 1.04, 1.045);
const float PATH_TRODDEN_UNEVENLY = 0.2;
// It is a pair of feet wide: bare within the first of these of its middle and as the ground beside it by the second (m);
// and litter and plants thin towards it over so much. (Twice as wide, and swept, it looked made.)
const vec2 PATH_WIDE = vec2(0.15, 0.55);
const vec2 PATH_CLEARS = vec2(0.35, 1.1);
// (Further off than this its edge never wanders, and none of it is worked out: PATH_CLEARS and half of all that moves it.)
const float PATHS_REACH = 2.9;
// How far its edge crumbles, by the ground's fine noise (m); and how much of a path is left where it is most grown over.
const float PATHS_EDGE_CRUMBLES = 1.5;
const float LEAST_WORN = 0.35;

// Bare rock on the highest ground, of which the atoll has little.
const vec3 ROCK_GREY = vec3(0.46, 0.44, 0.39);

vec4 treeCover = texture2D(uTreeCover, xz / TREE_COVER_SPAN + 0.5);
#ifdef INTO_SEA_PICTURE
sand *= mix(vec3(1.0), UNDER_A_SHRUB, treeCover.a);
diffuseColor.rgb = sand;
#else
vec4 turfPatterns = texture2D(uTurfPatterns, xz / TURF_PICTURE_SPAN + 0.5);
float edgeWander = (turfPatterns.a * 2.0 - 1.0) * TURF_WANDER_KEPT;
float layerHeight = height + edgeWander + (groundFbm(xz * 1.7) - 0.5) * 0.5;
float backOfBeach = smoothstep(1.15, 1.65, layerHeight);
// (What lies or stands on the open beach, a boulder or a log, shades the sand at its foot whatever the sun does; and so
// the sand has little of the relief the sun gives it in the open.)
sand *= mix(vec3(1.0), UNDER_A_SHRUB, treeCover.a * (1.0 - smoothstep(0.0, 0.3, backOfBeach)));
diffuseColor.rgb = sand;
sunOnSlopes *= mix(1.0, RELIEF_IN_SHADE, treeCover.a);

if (backOfBeach > 0.0) {
  float plantsEdge = layerHeight + (groundFbm(xz * 0.9 + 3.0) - 0.5) * 1.3 + (groundNoise(xz * 3.3) - 0.5) * 0.30;
  // (0 on the open beach, 1 inland: it comes in over a broad, ragged band, in islands and tongues)
  float inland = smoothstep(INLAND_BETWEEN.x, INLAND_BETWEEN.y, plantsEdge);
  float lushness = turfPatterns.r;
  float dryness = turfPatterns.g;
  float broadWaves = turfPatterns.b * 2.0 - 1.0;
  float underCrown = treeCover.r;
  float atShrubsFoot = treeCover.g;
  float deepShade = treeCover.b;
  float patchy = groundFbm(xz * 0.33 + 40.0) - 0.5;

  float handsBreadthNoise = groundNoise(xz * 7.3 + 3.0);
  float fingersBreadthNoise = groundNoise(xz * 23.0);
  float halfStepNoise = groundNoise(xz * 1.9 + 21.0);
  float crumb = 0.5 * halfStepNoise + 0.32 * handsBreadthNoise + 0.18 * fingersBreadthNoise;
  float clump = rankOfClump(crumb, 1.9);

  // (A path's edge wanders by a step and more, and crumbles: litter and creepers come in over it by tongues. With an edge a
  // hand wide and a foot's wander it was a paved ribbon.)
  float onPath = 0.0;
  float offPath = 1.0;
  float pathAway = inland > 0.0 ? footpathDistance(xz) : PATHS_REACH;
  if (pathAway < PATHS_REACH) {
    float fromPath = pathAway + (groundNoise(xz * 0.23 + 3.0) - 0.5) * 1.3
      + (groundNoise(xz * 0.9) - 0.5) * 0.8 + (crumb - 0.5) * PATHS_EDGE_CRUMBLES;
    // (and it is worn bare in one stretch and grown over in the next)
    float worn = mix(LEAST_WORN, 1.0, smoothstep(0.3, 0.6, groundNoise(xz * 0.31 + 77.0))) * inland;
    onPath = smoothstep(PATH_WIDE.y, PATH_WIDE.x, fromPath) * worn;
    offPath = 1.0 - smoothstep(PATH_CLEARS.y, PATH_CLEARS.x, fromPath) * worn;
  }

  vec3 ground = sand * mix(vec3(1.0), GROVE_SAND, max(inland, 0.6 * backOfBeach));
  ground *= mix(vec3(1.0), DEEP_SHADE_STAIN, deepShade * inland);
  ground *= mix(vec3(1.0), SAND_AMONG_LITTER,
    smoothstep(CROWNS_CLOSE.x, CROWNS_CLOSE.y, deepShade + 0.5 * patchy) * inland * offPath);

  // Soil's edge is a crumb's: dark over pale in specks and tongues, by the ground's fine noise, never a line; and it goes
  // by the ground's own wander over a step or two, without which a tree's patch of soil was a disc.
  float soilIsMade = dot(SOIL_GATHERS, vec3(underCrown, deepShade, lushness));
  float soilCover = 0.0;
  if (inland > 0.0 && soilIsMade > SOIL_NEEDS.x) {
    float soilGathers = soilIsMade
      + 2.0 * (groundFbm(xz * 0.23 + 57.0) - 0.5) + 0.5 * patchy + 0.6 * (groundNoise(xz * 0.8 + 11.0) - 0.5);
    float soil = smoothstep(SOIL_BETWEEN.x, SOIL_BETWEEN.y, soilGathers) * inland * offPath
      * smoothstep(SOIL_NEEDS.x, SOIL_NEEDS.y, soilIsMade);
    soilCover = smoothstep(1.0 - soil, 1.12 - soil, crumb) * step(0.004, soil);
    ground = mix(ground, SOIL * (0.82 + 0.36 * groundNoise(xz * 5.1 + 8.0)), soilCover);
  }

  if (onPath > 0.0) {
    float trodden = 0.6 * groundNoise(xz * 0.62 + 17.0) + 0.25 * handsBreadthNoise + 0.15 * fingersBreadthNoise - 0.5;
    ground *= mix(vec3(1.0), PATH_SAND * (1.0 + PATH_TRODDEN_UNEVENLY * trodden), onPath);
  }

  // How strongly the sun shades the things that lie here.
  float sunOnThings = (1.0 - thingsBlur) * sunOnRelief;
  #include "stones"
  #include "litter"
  #include "low-plants"

  if (height > 9.5) {
    float rock = smoothstep(10.6, 12.6, height + (groundNoise(xz * 0.5) - 0.5) * 2.0);
    ground = mix(ground, ROCK_GREY * (0.7 + 0.6 * groundFbm(xz * 1.5)), rock);
  }
  // Under a shrub's low roof the ground is dark whatever the sky: little of the sky is seen from there. (The lamp's shadow
  // is the sun's alone, and under cloud a bush stood on ground as light as the open sand.)
  ground *= mix(vec3(1.0), UNDER_A_SHRUB, treeCover.a * smoothstep(0.0, 0.3, backOfBeach));
  diffuseColor.rgb = ground;
}
#endif
