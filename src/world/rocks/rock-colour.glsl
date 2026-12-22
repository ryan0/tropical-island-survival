// Rock colour. The mesh brings the rock's own tone and how deep in a hollow each point is (vColor); this adds the
// skin of old coral rock, a scan of the real thing (coral-rock-picture.ts) laid on from three sides so that it never
// stretches, at two sizes: its lights and darks, its pits, and which way each lump of it faces, lit by the sun. Tops
// are bleached; and the sea leaves its marks - a pale band of barnacles above a dark wet band at the waterline, and
// the water's own tint below it.
// rock-material.ts puts this inside three.js's Lambert fragment shader in place of <color_fragment>, wrapped in
// braces; three.js lights the diffuseColor it leaves, with the sun's light as netOfLight and shadowFilledIn say
// (shaders/sunlight-under-water.ts). Needs vColor from three.js, and from rock-declarations.glsl uCoralRock, uDetail,
// uSeaLevel, uSunDirection, uDaylight, vSurfacePosition, vSurfaceNormal, seaTint, netOfLightUnderSea,
// shadowFilledUnderSea and the ROCK_ defines.

// The skin read again so much finer, and shifted, so that the two sizes' patterns do not line up: what is seen of a
// rock at arm's length.
const float FINER = 3.7;
const float FINER_SHIFT = 0.31;
// How light the scan is on the whole.
const float MEAN_LIGHT = 0.62;
// What its hollows and its darks take from it on the whole is given back.
const float AS_LIGHT_AGAIN = 1.45;
// Its patches of bare coral, paler and warmer than the weathered skin round them: from how light a dot they begin.
const vec2 BARE_CORAL_FROM = vec2(0.66, 0.86);
const vec3 BARE_CORAL = vec3(0.60, 0.545, 0.45);
// The skin's own colour: greyer where it is dark with weather, browner where it is worn.
const vec3 WEATHERED = vec3(0.93, 0.98, 1.0);
const vec3 WORN = vec3(1.08, 1.0, 0.86);
// How low in a hollow the light is lost, and the sun's and the sky's shares in lighting the relief.
const vec2 HOLLOWS = vec2(0.66, 0.3);
const float SUN_ON_RELIEF = 0.85;
const float SKY_ON_RELIEF = 0.35;
const vec3 BLEACHED_COLOUR = vec3(0.66, 0.63, 0.57);
const vec3 BARNACLE_COLOUR = vec3(0.80, 0.78, 0.72);
// What wet rock keeps of each colour.
const vec3 WET_ROCK = vec3(0.62, 0.66, 0.58);

vec3 rockPoint = vSurfacePosition;
vec3 rockNormal = normalize(vSurfaceNormal);
// (Each side counts by the fourth power of how squarely it faces: where two sides' skins are mixed half and half
// neither can be made out.)
// (And by the face's own way as much as by the normal its corners give it, which on a spiked rock is not the
// face's: there the skin was drawn out in streaks down the steep ones.)
vec3 faceNormal = cross(dFdx(rockPoint), dFdy(rockPoint));
faceNormal = normalize(faceNormal * (dot(faceNormal, rockNormal) < 0.0 ? -1.0 : 1.0) + rockNormal * 1e-9);
vec3 sideWeights = 0.7 * faceNormal + 0.3 * rockNormal;
sideWeights *= sideWeights;
sideWeights *= sideWeights;
sideWeights /= sideWeights.x + sideWeights.y + sideWeights.z;

// The skin at its two sizes: how light, how high, and how it slopes
vec3 onSkin = rockPoint * ROCK_SCALE;
vec4 broadX = texture2D(uCoralRock, onSkin.zy);
vec4 broadY = texture2D(uCoralRock, onSkin.xz);
vec4 broadZ = texture2D(uCoralRock, onSkin.xy);
vec4 broad = broadX * sideWeights.x + broadY * sideWeights.y + broadZ * sideWeights.z;
vec3 onFinerSkin = onSkin * FINER + FINER_SHIFT;
vec4 finerX = texture2D(uCoralRock, onFinerSkin.zy);
vec4 finerY = texture2D(uCoralRock, onFinerSkin.xz);
vec4 finerZ = texture2D(uCoralRock, onFinerSkin.xy);
vec4 finer = finerX * sideWeights.x + finerY * sideWeights.y + finerZ * sideWeights.z;

// Which way the skin faces: the mesh's own way, tipped by the slopes of each side's picture in the world
// (the finer one strong in some places and all but gone in others: rock is scooped smooth here and pitted there,
// and with one grain all over it was bark)
float pitted = smoothstep(0.35, 0.7, texture2D(uDetail, (rockPoint.zy + rockPoint.x * vec2(0.7, 0.5)) * 0.21 + 0.4).b);
float fineness = mix(0.12, 0.75, pitted);
float level = 0.5 + 0.5 * fineness;
vec2 slopeX = (broadX.ba + fineness * finerX.ba - level) * sideWeights.x;
vec2 slopeY = (broadY.ba + fineness * finerY.ba - level) * sideWeights.y;
vec2 slopeZ = (broadZ.ba + fineness * finerZ.ba - level) * sideWeights.z;
vec3 rises = 2.0 * CORAL_ROCK_STEEPEST * ROCK_RELIEF
  * vec3(slopeY.x + slopeZ.x, slopeX.y + slopeZ.y, slopeX.x + slopeY.y);
vec3 facing = normalize(rockNormal - rises + dot(rises, rockNormal) * rockNormal);

// Its lights and darks, over blotches a step across (so that the picture coming round again is not seen)
float light = mix(MEAN_LIGHT, broad.r, 0.85) + 0.8 * fineness * (finer.r - MEAN_LIGHT);
float blotches = texture2D(uDetail, (rockPoint.xz + rockPoint.y * vec2(0.8, 0.6)) * 0.13).b;
vec3 rockColour = vColor * AS_LIGHT_AGAIN * (0.72 + 0.56 * blotches) * pow(max(light, 0.05) / MEAN_LIGHT, 1.2)
  * mix(WEATHERED, WORN, smoothstep(0.45, 0.8, light));
float bareCoral = smoothstep(BARE_CORAL_FROM.x, BARE_CORAL_FROM.y, light) * smoothstep(0.3, 0.6, blotches);
rockColour = mix(rockColour, BARE_CORAL * (0.7 + 0.5 * finer.r), ROCK_BARE * bareCoral);

// Bleached by the sun: tops, clear of the sea, in patches
float heightAboveSea = rockPoint.y - uSeaLevel;
float onTop = smoothstep(0.2, 0.85, facing.y);
float clearOfTheSea = smoothstep(0.25, 1.1, heightAboveSea);
float bleachPatches = smoothstep(0.35, 0.75, 0.5 * blotches + 0.5 * broad.g);
rockColour = mix(rockColour, BLEACHED_COLOUR * light / MEAN_LIGHT, ROCK_BLEACH * onTop * clearOfTheSea * bleachPatches);

// Barnacles and oysters: pale crusty specks in clusters (the finer skin's pale spots, where the blotches allow), in a band
// that fades out 0.35 m below the still surface and 0.8 m above it
float barnacleBand = smoothstep(0.80, 0.45, heightAboveSea) * smoothstep(-0.35, 0.1, heightAboveSea);
float barnacles = barnacleBand * smoothstep(0.66, 0.8, finer.r) * smoothstep(0.35, 0.6, blotches) * ROCK_BARNACLE;
rockColour = mix(rockColour, BARNACLE_COLOUR, barnacles);

// Wet rock is dark at the waterline; well under water it is not seen as wet, only through the water
float wetness = smoothstep(0.30, 0.02, heightAboveSea) * (0.4 + 0.6 * smoothstep(-0.9, -0.2, heightAboveSea));
rockColour = mix(rockColour, rockColour * WET_ROCK, wetness);

// Its relief, in the light: hollows are dark, and each lump is lit on the side it turns to the sun, and a little by
// the sky above
float inHollow = smoothstep(HOLLOWS.x, HOLLOWS.y, broad.g) + fineness * smoothstep(HOLLOWS.x, HOLLOWS.y, finer.g);
rockColour *= 1.0 - ROCK_PIT * min(inHollow, 1.0);
vec3 tipped = facing - rockNormal;
outOfShadow = getShadowMask();
rockColour *= clamp(1.0 + SUN_ON_RELIEF * uDaylight * outOfShadow * dot(tipped, uSunDirection) + SKY_ON_RELIEF * tipped.y, 0.35, 1.8);

// The water's own tint below that, in full for rock
diffuseColor.rgb = seaTint(rockColour, rockPoint, 1.0);
netOfLight = netOfLightUnderSea(rockPoint, clamp(rockNormal.y, 0.0, 1.0));
shadowFilledIn = shadowFilledUnderSea(rockPoint);
sunPastBody = sunPastOwnBody(rockPoint);
