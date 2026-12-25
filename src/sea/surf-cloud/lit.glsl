// Which puff of the picture it wears, and the light on it.
//
// Goes by the parts before it. Sets what surf-cloud.frag.glsl is handed.

// The picture (surf-puffs.ts): so many puffs side by side, the first of them billows, the rest thrown up from a point at
// their foot.
const float PUFFS_IN_PICTURE = 8.0;
const float BILLOWS_IN_PICTURE = 5.0;
// How far the mist is drops alone.
const float MIST_IS_DROPS = 0.8;
// A wave this low is too thin to stand in its own shade, and one this high does.
const vec2 SHADES_ITSELF_FROM = vec2(0.4, 1.3);
// The sky's light beside the sun's.
const vec4 SKY_LIGHTS_FROM = vec4(0.45, 0.10, 0.10, 0.25);
// The cloud stands in bursts, so many metres along the crest and so many wave heights up, that change so many times a
// second: in their shade and in their light a puff has so much of its own light.
const vec2 BURSTS_ACROSS = vec2(1.3, 0.34);
const float BURSTS_CHANGE = 0.5;
const vec2 BURSTS_LIT = vec2(0.22, 1.80);
// (evener on the shore: a puff there in a big wave's shade was a bruise on clear water)
const vec2 SHORE_BURSTS_LIT = vec2(0.75, 1.40);

float ofKind = fract(ownKind * 7.0 + 0.31);
float inPicture = isThrown > 0.5
  ? BILLOWS_IN_PICTURE + floor(ofKind * (PUFFS_IN_PICTURE - BILLOWS_IN_PICTURE))
  : floor(ofKind * BILLOWS_IN_PICTURE);
vOnPicture = vec2((inPicture + 0.5 + 0.49 * mirrored * aPuff.x) / PUFFS_IN_PICTURE, 0.5 + 0.5 * aPuff.y);
vPuff = vec4(thick, mix(ofLife, ageOfBurst, isBurst),
  max(1.0 - smoothstep(SHADES_ITSELF_FROM.x, SHADES_ITSELF_FROM.y, waveHeight), isFroth),
  max(isFroth, MIST_IS_DROPS * isMist));
// The sun as this puff has it, turned and mirrored as it is.
vec3 sunInView = (viewMatrix * vec4(uSunDirection, 0.0)).xyz;
vec2 sunOnPuff = vec2((sunInView.x * turnedBy.x + sunInView.y * turnedBy.y) * mirrored,
  sunInView.y * turnedBy.x - sunInView.x * turnedBy.y);
// (the froth is thin, and has the light from every side)
vec4 litFrom = SKY_LIGHTS_FROM + max(vec4(sunOnPuff.y, sunOnPuff.x, -sunOnPuff.x, sunInView.z), isFroth);
vLitFrom = litFrom / dot(litFrom, vec4(1.0));
vSunBehind = sunIsBehind(middle.xz - cameraPosition.xz, uSunDirection, uNight);
float cornerHeight = height + fromMiddle.y * viewMatrix[1][1];
vHeightsUp = (cornerHeight - footLevel) / waveHeight;
// (Over many puffs together there is light here and shade there, as one burst stands before another: with the puffs'
// own light alone it was one even mottling. Not the froth on the lip.)
float burstHere = noise(vec2(alongCrest / BURSTS_ACROSS.x, vHeightsUp / BURSTS_ACROSS.y - uTime * BURSTS_CHANGE));
vec2 burstsLit = mix(BURSTS_LIT, SHORE_BURSTS_LIT, onShore);
vLitFrom *= mix(mix(burstsLit.x, burstsLit.y, smoothstep(0.25, 0.75, burstHere)), 1.0, isFroth);
