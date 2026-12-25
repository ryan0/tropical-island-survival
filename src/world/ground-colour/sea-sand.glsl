// The sand of the sea's floor. Close to a shore it is clean and the small waves comb it into ripples, lit on the side
// towards the sun. Deeper it is lived in: shrimps and worms heap it into humps beside the pits they dig (the blue of the
// sea bed's picture), more in one stretch and fewer in the next, and the sand they leave alone takes a gold-brown film of
// algae that their fresh heaps stand out of pale. None of that by a reef, where fish keep a halo of sand bare.
//
// Goes by the colour laid so far and by reef-layout.glsl. Sets sand, which the parts after it lay things over.

// Between these depths (m) the sea's floor goes from the colour of wet sand to its own.
const vec2 SOAKED_SAND = vec2(0.2, 1.3);
// The humps and pits come in between these depths (m); how strongly their slopes are lit and shaded; and how far the sand's
// lightness wanders from stretch to stretch.
const vec2 LIVED_IN_BELOW = vec2(1.1, 2.4);
const float SAND_RELIEF = 3.0;
const float SAND_VARIES = 0.1;
// It has the beach's own grains, flecks and little holes, by so much light and dark. (By the rock's grain it had the rock's
// blotches and cracks.)
const float SEA_SANDS_GRAIN = 0.55;

// The film of algae: it comes in between these values of its broad pattern, the sand's colour is multiplied by this under
// it, and even where it grows thickest it covers no more of the sand than so much.
const vec2 FILM_BETWEEN = vec2(0.46, 0.64);
const vec3 FILM_ON_SAND = vec3(0.86, 0.83, 0.74);
const float MOST_FILM = 0.62;
// (Its blotches: the sea bed's painted patchwork shows as film where it is under the first number plus the second times how
// much film grows, and their edges are as soft as the third. Even at its most it is dark blotches on pale sand: with the
// sand left only as holes in it, it was a soldier's camouflage.)
const vec3 FILM_BLOTCHES = vec3(0.06, 0.22, 0.14);
// (How far the fine grain's height and its light and dark break them into tufts; and the darkest of that grain it takes: the
// rock's cracks are darker.)
const vec2 FILMS_TUFTS = vec2(0.6, 0.7);
const float GRAIN_WITHOUT_CRACKS = 0.09;

// The ripples: they come in between the first two depths and are gone between the last two (m); how strongly one is shaded
// by its slope towards the sun; and they stand in patches, with half as strong ones between. (Every one as strong as the
// next, they were corduroy; with next to none between, whole floors had lost them.)
const vec4 RIPPLES_BETWEEN = vec4(0.25, 0.7, 2.5, 4.5);
const float RIPPLE_SHADE = 0.45;
const vec2 RIPPLES_PATCHY = vec2(0.38, 0.62);
const vec2 RIPPLES_STRENGTH = vec2(0.5, 1.0);

float sandsPatches = groundNoise(xz * 0.21 + 17.0);
float filmsPatches = groundNoise(xz * 0.13 + 63.0);
vec3 sand = diffuseColor.rgb * (1.0 + SAND_VARIES * (sandsPatches - 0.5));
#ifdef SWASH_KEPT
// (What is always under the sea is as wet as what the waves have just left, and looks it until there is water enough over
// it: at once as pale as dry sand, the first metre of the sea was a milky band beside a tan beach.)
sand *= mix(vec3(1.0), WET_SAND, (1.0 - wettedBySwash) * (1.0 - lagoonSide)
  * (1.0 - smoothstep(SOAKED_SAND.x, SOAKED_SAND.y, waterDepth)));
#endif
float livedIn = smoothstep(LIVED_IN_BELOW.x, LIVED_IN_BELOW.y, waterDepth)
  * mix(0.3, 1.0, smoothstep(0.3, 0.62, groundNoise(xz * 0.083 + 44.0))) * (1.0 - 0.85 * nearReef);
// (where less lives, only the tallest humps stand, and no pits)
float humpsFrom = mix(0.9, 0.0, livedIn);
float humps = max(seaBed.b, humpsFrom);
float humpsSunward = max(seaBedSunward.b, humpsFrom);
sand *= clamp(1.0 + SAND_RELIEF * (humps - humpsSunward) * uDaylight, 0.6, 1.3);
float freshHeap = smoothstep(0.42, 0.75, humps);
sand *= 1.0 + SEA_SANDS_GRAIN * sandsGrain * smoothstep(0.1, 0.6, waterDepth) * exp(-cameraDistance * 0.12);

// (The film lies in blotches a hand to an arm across. They are the painted patchwork of the sea bed's picture, which on rock
// is turf: as noise cut at a level they were an airbrushed stain. Far off, where the picture has faded, there is only how
// much of it there is. And each blotch is a gathering of tufts, by the rock's fine grain: cut out by the patchwork alone,
// it had a coast like a map's.)
float filmGrows = smoothstep(FILM_BETWEEN.x, FILM_BETWEEN.y, filmsPatches + 0.3 * (stretch - 0.5))
  * smoothstep(0.9, 2.0, waterDepth) * (1.0 - smoothstep(9.0, 14.0, waterDepth)) * (1.0 - nearReef) * MOST_FILM;
float tufts = FILMS_TUFTS.x * (bedFinely.a - SEA_BED_AVERAGES.a) + FILMS_TUFTS.y * max(rockGrain, -GRAIN_WITHOUT_CRACKS);
float filmsBlotches = 1.0 - smoothstep(FILM_BLOTCHES.x + FILM_BLOTCHES.y * filmGrows,
  FILM_BLOTCHES.x + FILM_BLOTCHES.y * filmGrows + FILM_BLOTCHES.z, seaBed.g - tufts);
float film = mix(filmsBlotches, filmGrows, floorBlurs) * step(0.004, filmGrows) * (1.0 - freshHeap);
sand *= mix(vec3(1.0), FILM_ON_SAND, film);

float ripplesHere = smoothstep(RIPPLES_BETWEEN.x, RIPPLES_BETWEEN.y, waterDepth)
  * (1.0 - smoothstep(RIPPLES_BETWEEN.z, RIPPLES_BETWEEN.w, waterDepth)) * (1.0 - 0.4 * film)
  * (1.0 - 0.8 * livedIn)
  * mix(RIPPLES_STRENGTH.x, RIPPLES_STRENGTH.y,
    smoothstep(RIPPLES_PATCHY.x, RIPPLES_PATCHY.y, 0.5 * (sandsPatches + filmsPatches)));
// (the picture's slopes are along the shore and out from it: turned here to the world's east and south)
vec2 outFromCentre = xz / max(fromCentre, 1.0);
vec2 rippleSlope = sandRipples.x * vec2(-outFromCentre.y, outFromCentre.x) + sandRipples.y * outFromCentre;
sand *= 1.0 + dot(rippleSlope, -towardsSun) * RIPPLE_SHADE * ripplesHere;
