// Which point of the ground this dot shows, how far off that is and how much ground the dot takes in, and where on the
// atoll it lies. All of it is worked out before any branch: only there can the card say how a value changes from one
// dot to the next.
//
// Sets groundPoint, height, xz and waterDepth; toCamera, cameraDistance, groundInADot and its two steps, farOff and
// thingsBlur; metresOffshore, landWidth, lagoonSide, shoreRound and roundTheShore; towardsSun, outOfShadow and
// sunOnRelief.

// The pictures' single things show within the first distance (m) and have blurred to an average by the second; and
// between these lengths of ground to a dot, along its longer way (m), they go THINGS_BLUR of the way there.
const vec2 THINGS_SHOW_WITHIN = vec2(9.0, 30.0);
const vec2 THINGS_BLUR_BETWEEN = vec2(0.02, 0.12);
const float THINGS_BLUR = 0.75;

// On the screen the point is the one drawn here. In the picture of what is under the sea the ground's corners are drawn
// on the lines they seem to lie on, and each dot between them works out for itself which point the law of refraction
// shows along the eye's line through it (shaders/shared/seen-through-surface.glsl; intoSeaPicture, vPlaceFromEye and
// vMovedInPicture are sea/water-as-fog.ts's).
vec3 groundPoint = vGroundPosition;
// (the way this dot's flat piece of the ground faces)
#ifdef CAN_MEASURE_ACROSS_A_PIXEL
vec3 pieceFaces = cross(dFdx(vGroundPosition), dFdy(vGroundPosition));
pieceFaces *= (pieceFaces.y < 0.0 ? -1.0 : 1.0) * inversesqrt(max(dot(pieceFaces, pieceFaces), 1e-24));
#else
vec3 pieceFaces = vec3(0.0, 1.0, 0.0);
#endif
#ifdef INTO_SEA_PICTURE
if (uGroundSeenDotByDot > 0.5) {
  float raisingLevel = uCameraPosition.y - intoSeaPicture.w;
  float under = raisingLevel - vGroundPosition.y;
  // (by as much of the moving as the corners were given: none out of the sea, less and less in the deep)
  float moved = step(0.0, under) * (1.0 - smoothstep(NOT_RAISED_BELOW.x, NOT_RAISED_BELOW.y, under));
  // (the eye's line through this dot, turned from the eye's own axes into the world's)
  vec3 eyesLine = normalize((vec4(vPlaceFromEye.xyz + vMovedInPicture, 0.0) * viewMatrix).xyz);
  vec3 seenAt = seenThroughSurface(uCameraPosition, eyesLine, raisingLevel, vGroundPosition, pieceFaces,
    bentLeavingSea(intoSeaPicture.z));
  groundPoint = mix(vGroundPosition, seenAt, moved);
  // (and the sun's shadow is looked up at that point, not at the triangle's)
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  groundShadowShift = directionalShadowMatrix[ 0 ] * vec4(groundPoint - vGroundPosition, 0.0);
  #endif
}
#endif
outOfShadow = getShadowMask();
// How much sun there is here to light one side of a thing and leave the other dark.
float sunOnRelief = uDaylight * mix(RELIEF_IN_SHADE, 1.0, outOfShadow);
float height = groundPoint.y;
vec2 xz = groundPoint.xz;
#ifdef ABOVE_STILL_SEA
const float waterDepth = 0.0;
#else
float waterDepth = max(uSeaLevel - height, 0.0);
#endif
#ifdef CAN_MEASURE_ACROSS_A_PIXEL
float depthAcrossPixel = max(fwidth(waterDepth), 1e-5);
groundStepX = dFdx(xz);
groundStepY = dFdy(xz);
groundInADot = max(length(groundStepX), length(groundStepY));
#endif

// (uCameraPosition, not three.js's cameraPosition, which three.js does not fill in for this kind of material)
vec3 toCamera = uCameraPosition - groundPoint;
float cameraDistance = length(toCamera);
// (0 where the pictures' single things show, 1 where they have blurred)
float farOff = smoothstep(THINGS_SHOW_WITHIN.x, THINGS_SHOW_WITHIN.y, cameraDistance);
// (and on land for the most part where a dot takes in several of them, however near: cut out of their pictures there,
// they blinked as the eye went by)
float thingsBlur = max(farOff, THINGS_BLUR * smoothstep(THINGS_BLUR_BETWEEN.x, THINGS_BLUR_BETWEEN.y, groundInADot));

// Which side of the land this is: lagoonSide is 1 on the lagoon's side (still water, no surf), 0 on the ocean's.
// (shoreRound is the shore's shape in this direction, from the picture the water's shader reads too: the ocean
// shoreline's distance from the centre, the reef's share of its full width, the land's width, the sea's edge now.)
float directionFromCentre = atan(xz.y, xz.x);
float roundTheShore = directionFromCentre / FULL_TURN + 0.5;
vec4 shoreRound = texture2D(uShoreNow, vec2(roundTheShore, SWASH_ROW_OF_SHORE));
float shoreRadius = shoreRound.r + SHORE_ROUND_FROM;
float landWidth = shoreRound.b;
float metresOffshore = length(xz) - shoreRadius;   // outside the ocean beach line (negative inland)
float lagoonSide = 1.0 - smoothstep(-0.7, -0.4, metresOffshore / landWidth);

vec2 towardsSun = normalize(uSunDirection.xz + 1e-4);
