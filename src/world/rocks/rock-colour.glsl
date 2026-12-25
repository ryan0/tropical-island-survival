// Rock colour. The mesh brings the rock's own tone and how much of the sky each point sees (vColor); this adds the
// skin of old coral rock, a scan of the real thing (coral-rock-picture.ts) laid on from three sides so that it never
// stretches, at two sizes: its lights and darks, its pits, and which way each lump of it faces, lit by the sun. Tops
// are bleached, sand laps against the foot; and the sea leaves its marks - a pale band of barnacles above a dark
// band of algae and wet at the waterline, and the water's own tint below it.
// rock-material.ts puts this inside three.js's Lambert fragment shader in place of <color_fragment>, wrapped in
// braces; three.js lights the diffuseColor it leaves, with the sun's light as netOfLight and shadowFilledIn say
// (shaders/sunlight-under-water.ts). Needs vColor from three.js, and from rock-declarations.glsl uCoralRock, uDetail,
// uSeaLevel, uSunDirection, uDaylight, vSurfacePosition, vSurfaceNormal, vOverSand, seaTint, netOfLightUnderSea,
// shadowFilledUnderSea and the uRock uniforms.

// The skin read again so much finer, and shifted, so that the two sizes' patterns do not line up: what is seen of a
// rock at arm's length.
const float FINER = 4.7;
const float FINER_SHIFT = 0.31;
// How light the scan is on the whole.
const float MEAN_LIGHT = 0.62;
// What its hollows and its darks take from it on the whole is given back.
const float AS_LIGHT_AGAIN = 1.45;
// Its patches of bare coral, paler and warmer than the weathered skin round them: from how light a dot they begin.
const vec2 BARE_CORAL_FROM = vec2(0.66, 0.86);
const vec3 BARE_CORAL = vec3(0.61, 0.605, 0.585);
// The skin's own colour: greyer where it is dark with weather, browner where it is worn.
const vec3 WEATHERED = vec3(0.97, 0.985, 1.0);
const vec3 WORN = vec3(1.0, 0.99, 0.97);
// How low in a hollow the light is lost, and the sun's and the sky's shares in lighting the relief.
const vec2 HOLLOWS = vec2(0.66, 0.3);
// How dark the finer skin's own pits are where it is smooth: the pores every old coral has.
const float PORES = 0.3;
const float SUN_ON_RELIEF = 0.62;
const float SKY_ON_RELIEF = 0.25;
const vec3 BLEACHED_COLOUR = vec3(0.605, 0.602, 0.59);
const vec3 BARNACLE_COLOUR = vec3(0.80, 0.78, 0.72);
// What wet rock keeps of each colour.
const vec3 WET_ROCK = vec3(0.62, 0.635, 0.61);
// The film of algae on rock the tide and the spray keep damp: olive to black, up to so high above the sea, in patches.
const vec3 ALGAE = vec3(0.555, 0.565, 0.515);
const vec2 ALGAE_FADE = vec2(0.75, 0.1);
// Sand on a rock's foot: how high it laps, dry and level; and its colour.
const float SAND_LAPS = 0.2;
const vec3 SAND_ON_ROCK = vec3(0.72, 0.70, 0.655);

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
vec3 onSkin = rockPoint * uRockScale;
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
float fineness = mix(0.12, 0.5, pitted);
float level = 0.5 + 0.5 * fineness;
vec2 slopeX = (broadX.ba + fineness * finerX.ba - level) * sideWeights.x;
vec2 slopeY = (broadY.ba + fineness * finerY.ba - level) * sideWeights.y;
vec2 slopeZ = (broadZ.ba + fineness * finerZ.ba - level) * sideWeights.z;
vec3 rises = 2.0 * CORAL_ROCK_STEEPEST * uRockRelief
  * vec3(slopeY.x + slopeZ.x, slopeX.y + slopeZ.y, slopeX.x + slopeY.y);
vec3 facing = normalize(rockNormal - rises + dot(rises, rockNormal) * rockNormal);

// Its lights and darks, over blotches a step across (so that the picture coming round again is not seen)
float light = mix(MEAN_LIGHT, broad.r, 0.65) + 0.8 * fineness * (finer.r - MEAN_LIGHT);
float blotches = texture2D(uDetail, (rockPoint.xz + rockPoint.y * vec2(0.8, 0.6)) * 0.13).b;
vec3 rockColour = vColor * AS_LIGHT_AGAIN * (0.72 + 0.56 * blotches) * pow(max(light, 0.05) / MEAN_LIGHT, 1.1)
  * mix(WEATHERED, WORN, smoothstep(0.45, 0.8, light));
float bareCoral = smoothstep(BARE_CORAL_FROM.x, BARE_CORAL_FROM.y, light) * smoothstep(0.3, 0.6, blotches);
rockColour = mix(rockColour, BARE_CORAL * (0.7 + 0.5 * finer.r), uRockBare * bareCoral);

// Bleached by the sun: tops, clear of the sea, in patches
float heightAboveSea = rockPoint.y - uSeaLevel;
float onTop = smoothstep(0.2, 0.85, facing.y);
float clearOfTheSea = smoothstep(0.2, 0.9, heightAboveSea);
float bleachPatches = smoothstep(0.35, 0.75, 0.5 * blotches + 0.5 * broad.g);
rockColour = mix(rockColour, BLEACHED_COLOUR * light / MEAN_LIGHT, uRockBleach * onTop * clearOfTheSea * bleachPatches);

// A film of algae where it is kept damp
float damp = smoothstep(ALGAE_FADE.x, ALGAE_FADE.y, heightAboveSea + 0.5 * (blotches - 0.5));
rockColour = mix(rockColour, rockColour * ALGAE, damp * (0.55 + 0.45 * smoothstep(0.75, 0.45, light)));

// Barnacles and oysters: pale crusty specks in clusters (the finer skin's pale spots, where the blotches allow), in a band
// that fades out 0.35 m below the still surface and 0.8 m above it
float barnacleBand = smoothstep(0.80, 0.45, heightAboveSea) * smoothstep(-0.35, 0.1, heightAboveSea);
float barnacles = barnacleBand * smoothstep(0.66, 0.8, finer.r) * smoothstep(0.35, 0.6, blotches) * uRockBarnacle;
rockColour = mix(rockColour, BARNACLE_COLOUR, barnacles);

// Wet rock is dark at the waterline; well under water it is not seen as wet, only through the water
float wetness = smoothstep(0.30, 0.02, heightAboveSea) * (0.4 + 0.6 * smoothstep(-0.9, -0.2, heightAboveSea));
rockColour = mix(rockColour, rockColour * WET_ROCK, wetness);

#ifdef ROCK_BEDS_APART
// The edges of its beds, where it is broken: thin dark lines, nearly level, no two beds as thick or as dark, each line
// lost in places (evenly spaced and unbroken they were courses of bricks)
float bedsUp = rockPoint.y / ROCK_BEDS_APART + 1.1 * (blotches - 0.5) + 0.2 * (broad.g - 0.5);
bedsUp += 0.4 * sin(2.1 * bedsUp);
float bedEdge = floor(bedsUp + 0.5);
float asDark = (0.1 + 0.36 * fract(bedEdge * 0.618 + 0.3)) * mix(0.45, 1.0, pitted);
rockColour *= 1.0 - asDark * smoothstep(0.16, 0.02, abs(bedsUp - bedEdge)) * smoothstep(0.75, 0.35, facing.y);
#endif

// Its relief, in the light: hollows are dark, and each lump is lit on the side it turns to the sun, and a little by
// the sky above
float inHollow = smoothstep(HOLLOWS.x, HOLLOWS.y, broad.g)
  + (PORES + fineness) * smoothstep(HOLLOWS.x, HOLLOWS.y, finer.g);
rockColour *= 1.0 - uRockPit * min(inHollow, 1.0);
// Sand laps against its foot, higher in its hollows and on what is level: a ragged edge and no cut
float sandLies = 0.55 * (1.0 - broad.g) + 0.45 * (1.0 - finer.g) + 0.3 * (blotches - 0.5);
float sandOnIt = smoothstep(0.45, -0.1, vOverSand / SAND_LAPS - 1.6 * sandLies * (0.6 + 0.4 * facing.y) + 0.35);
rockColour = mix(rockColour, SAND_ON_ROCK * (0.62 + 0.38 * smoothstep(0.2, 0.8, heightAboveSea)), 0.85 * sandOnIt);
// (and hides the relief under it)
vec3 tipped = (facing - rockNormal) * (1.0 - 0.8 * sandOnIt);
outOfShadow = getShadowMask();
rockColour *= clamp(1.0 + SUN_ON_RELIEF * uDaylight * outOfShadow * dot(tipped, uSunDirection) + SKY_ON_RELIEF * tipped.y, 0.35, 1.8);

// The water's own tint below that, in full for rock
diffuseColor.rgb = seaTint(rockColour, rockPoint, 1.0);
netOfLight = netOfLightUnderSea(rockPoint, clamp(rockNormal.y, 0.0, 1.0));
shadowFilledIn = shadowFilledUnderSea(rockPoint);
sunPastBody = sunPastOwnBody(rockPoint);
