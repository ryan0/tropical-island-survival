// The cloud field: how much cloud there is at any point of the air (see clouds.ts). Distances in km.
// cloud-field.ts is the program's copy of these sums: change both together.
//
// Needs the defines, written from clouds-config.ts by clouds.ts
//   EARTH_CURVE                 1/(2R) for the small earth the clouds sit on
//   SUNSET_LANE, SUNRISE_LANE   the bearings (x, z) along which cloud is kept thin
//   CLOUD_BASE                  the height of the clouds' flat bases (cloud-bake and cloud-shade use it too)
//   HIGHEST_TOP                 no cloud reaches higher (cloud-bake uses it)
//   WEATHER_MAP_SPAN            the km a side the weather map covers, then repeats
//   SHAPE_REPEAT                the shape noise repeats every this many km across
//   SHAPE_STRETCH               a km upward counts as this much of one across: in a cumulus, and in a tower
//   CUMULUS_TOPS                how high cumulus stand above their bases: the least, and how much more at most
//   TOWER_TOPS                  the same of the great ones,
//   IS_TOWER_BETWEEN            which a cloud comes to be between these two heights of its top
//   HORIZON_COVER               the field far out is never thinner than at this cover,
//   HORIZON_ROW_FROM            coming up to it between these two distances
//   EDGE_SHARPNESS              how sharply a cloud's edge goes from clear air to full cloud
//   NOISE_SIZE                  the shape noise is a cube this many dots a side, stored as its slices
//   NOISE_SLICES_ACROSS         laid out this many across and down one picture,
//   NOISE_TILE                  each this many dots square (with its border copied from the far side),
//   NOISE_PICTURE_WIDTH         in a picture this many dots wide
// Gives the includer weatherAt and cloudAt.

// The shape noise: a cube of noise that fills space, stored as slices (see readShapeNoise).
uniform sampler2D uShapeNoise;
// The weather map: red where cumulus grow, green where towers grow, blue how tall they grow, alpha the cirrus.
uniform sampler2D uWeatherMap;
// x, y: where the island is on the weather map (the whole field drifts with the wind). w: a different grain for
// each sky picture (cloud-bake only).
uniform vec4 uFieldPlace;
// The boil. x, y: how far the shapes have slid against the weather map; z: how far they have risen (not used:
// see cloudAt); w: how far the fine lumps have risen.
uniform vec4 uBoil;
// How cloudy it is: 0 clear .. 1 the full field.
uniform float uCloudCover;

// The fine lumps that nibble a cloud's edges are this many times smaller than its shapes.
const float LUMPS_FINER = 2.1;

// Where a point of a slice lies in the noise picture.
vec2 inNoisePicture(float slice, vec2 inSlice) {
  vec2 tile = vec2(mod(slice, NOISE_SLICES_ACROSS), floor(slice / NOISE_SLICES_ACROSS));
  return (tile * NOISE_TILE + inSlice) / NOISE_PICTURE_WIDTH;
}

// The noise that fills space, repeating every 1 each way: x and y lie within a slice, z runs through the slices.
vec4 readShapeNoise(vec3 p) {
  p = fract(p);
  float depth = p.z * NOISE_SIZE;
  float slice = floor(depth);
  float nextSlice = mod(slice + 1.0, NOISE_SIZE);
  // (one dot in, past the border)
  vec2 inSlice = 1.0 + p.xy * NOISE_SIZE;
  vec4 inThisSlice = texture2D(uShapeNoise, inNoisePicture(slice, inSlice));
  vec4 inNextSlice = texture2D(uShapeNoise, inNoisePicture(nextSlice, inSlice));
  return mix(inThisSlice, inNextSlice, depth - slice);
}

// 1 where the spot (x, z) lies along the lane, 0 well to one side of it.
float closenessToLane(vec2 xz, float far, vec2 lane) {
  return smoothstep(0.955, 0.992, dot(xz, lane) / max(far, 0.001));
}

// The weather over the spot under p: x = how much cloud grows there (0..1), y = how high its tops reach.
vec2 weatherAt(vec3 p) {
  // (the whole field drifts with the wind)
  vec4 weatherMap = texture2D(uWeatherMap, (p.xz - uFieldPlace.xy) / WEATHER_MAP_SPAN);
  float far = length(p.xz);

  // The lane the sun sets down: cloud that drifts into it thins away, so the sunset is never walled off.
  // (Two lanes: the one it sets down, and the one it rises up.)
  float nearLane = max(closenessToLane(p.xz, far, SUNSET_LANE), closenessToLane(p.xz, far, SUNRISE_LANE));
  float lane = nearLane * smoothstep(4.0, 9.0, far);

  // As it clears, only the strongest parts of the map still grow cloud, then none.
  float towersFrom = mix(0.95, 0.60, uCloudCover);
  float towersFull = mix(1.06, 0.74, uCloudCover);
  float towers = smoothstep(towersFrom, towersFull, weatherMap.g) * (1.0 - lane);

  // Fair-weather cumulus stand in a row along the horizon even when it is clear overhead. They thin out with
  // distance (or the horizon would be one bank of cloud); the towers do not.
  float rowOut = smoothstep(HORIZON_ROW_FROM.x, HORIZON_ROW_FROM.y, far);
  float coverThere = max(uCloudCover, HORIZON_COVER * rowOut);
  float cumulusFrom = mix(0.78, 0.34, coverThere);
  float cumulusFull = mix(1.0, 0.76, coverThere);
  // (the row is broken but goes all the way round: where the map of cumulus has a clear stretch, the map of heights
  // stands in for it; and low cumulus gather about a tower's foot, or a small one stands alone like an egg)
  float rowOnMap = max(weatherMap.r, 0.95 * max(weatherMap.b, weatherMap.g) * rowOut);
  float cumulusOnMap = smoothstep(cumulusFrom, cumulusFull, rowOnMap);
  float cumulusAtAll = smoothstep(0.0, 0.12, coverThere);
  float thinnedWithDistance = 1.0 - 0.3 * smoothstep(20.0, 50.0, far);
  float thinnedInLane = 1.0 - 0.6 * lane;
  float cumulus = cumulusOnMap * cumulusAtAll * 0.56 * thinnedWithDistance * thinnedInLane;

  // (A tower's sides rise steeply, and it is highest in its middle.)
  // (and a cumulus stands no taller for being where a tower only begins to be)
  float towerShare = smoothstep(0.12, 0.5, towers);
  float cumulusTops = CUMULUS_TOPS.x + CUMULUS_TOPS.y * weatherMap.b;
  float towerTops = (TOWER_TOPS.x + TOWER_TOPS.y * weatherMap.b) * (0.36 + 0.64 * smoothstep(0.2, 1.0, towers));
  float tops = CLOUD_BASE + mix(cumulusTops, towerTops, towerShare);

  // (never near to full from side to side: where all is cloud its lumps shape nothing, and it was one smooth dome,
  // or a block with square corners)
  // (and nearly so well out from its middle, or a small one is a post)
  return vec2(max(cumulus, smoothstep(0.0, 0.7, towers) * 0.66), tops);
}

// How much cloud there is at p (x: 0..1), how far up its cloud that is (y: 0 at the base, 1 at the top), and
// whether it is on one of the fine lumps (z: 1) or in a crease between them (0), given the weather there. Without the fine lumps that nibble its edges it is enough for working out shadows
// (cloud-field.ts has the same for the program).
vec3 cloudAt(vec3 p, vec2 weather, bool withFineLumps) {
  float cloudiness = weather.x;
  float tops = weather.y;
  // (above the curved sea: the ground curves away as for a small earth, so far clouds sink)
  float heightAboveSea = p.y + dot(p.xz, p.xz) * EARTH_CURVE;
  float upTheCloud = (heightAboveSea - CLOUD_BASE) / (tops - CLOUD_BASE);
  if (upTheCloud <= 0.0 || upTheCloud >= 1.0) return vec3(0.0);

  // A flat base, fullest a fifth of the way up, thinning to the top: only the strongest lumps reach it.
  float flatBase = smoothstep(0.0, 0.07, upTheCloud);
  // (towers stay full further up)
  float isTower = smoothstep(IS_TOWER_BETWEEN.x, IS_TOWER_BETWEEN.y, tops);
  float thinningFrom = mix(0.2, 0.3, isTower);
  float thinnedToTop = 1.0 - 0.9 * smoothstep(thinningFrom, 1.0, upTheCloud);
  float fullness = cloudiness * flatBase * thinnedToTop;

  // The shapes are stretched upward: columns that the flat base cuts across. (Stretched less, a cloud was the
  // middle of a lump that hung anywhere in the layer: a balloon, with no base.)
  vec2 inField = p.xz - uFieldPlace.xy;
  // (A tower is many lumps one over another, and stretched less, or it stands like a block of flats.)
  float stretch = mix(SHAPE_STRETCH.x, SHAPE_STRETCH.y, isTower);
  vec3 shapePoint = vec3(inField + uBoil.xy, (heightAboveSea - CLOUD_BASE) * stretch) / SHAPE_REPEAT;
  // (the shapes rise as they boil)
  shapePoint.z -= uBoil.z;
  float shape = readShapeNoise(shapePoint).r;
  float aboveThreshold = (shape - (1.0 - fullness)) / max(fullness, 0.05);
  if (aboveThreshold <= 0.0) return vec3(0.0);
  float onLump = 0.5;

  if (withFineLumps) {
    // Nibble the edges: round lumps left standing higher up (cauliflower), wisps left low down.
    vec3 lumpPoint = vec3(shapePoint.xy, heightAboveSea / SHAPE_REPEAT) * LUMPS_FINER;
    lumpPoint.z -= uBoil.w;
    float bigLumps = readShapeNoise(lumpPoint).g;
    float smallLumps = readShapeNoise(lumpPoint * 3.7).g;
    float lumps = bigLumps * 0.72 + smallLumps * 0.28;
    // (a cloud near by, and overhead, is seen so large that it wants finer lumps yet, or it is a blur)
    float nearBy = 1.0 - smoothstep(4.0, 9.0, length(p.xz));
    if (nearBy > 0.0) lumps += 0.3 * nearBy * (readShapeNoise(lumpPoint * 9.1).g - 0.5);
    float wispsToLumps = clamp(upTheCloud * 5.0, 0.0, 1.0);
    float nibble = mix(lumps, 1.0 - lumps, wispsToLumps) * 0.62;
    aboveThreshold = (aboveThreshold - nibble) / (1.0 - nibble);
    // (far off only the big ones are larger than a dot of the sky's picture: the small ones were a crumble)
    onLump = mix(bigLumps, lumps, 1.0 - smoothstep(12.0, 30.0, length(p.xz)));
  }

  return vec3(clamp(aboveThreshold * EDGE_SHARPNESS, 0.0, 1.0), upTheCloud, onLump);
}
