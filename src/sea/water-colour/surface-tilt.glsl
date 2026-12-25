// Which way the surface faces at this dot: the wave's own tilt, and on it the ripples, the lines up a face and the lip's
// grooves.
//
// Goes by wind-on-water.glsl, wave-face.glsl and lip.glsl. Sets normal; shownNormal, the wave's without its ripples;
// ripplesOnSlope, seasRipplesLeft and shadedByRipples; alongWave, the level way along the wave; isFace, onShore and
// isUnderside.

// How much steeper the swell looks from afar than it stands: so many times as much again, coming in between these
// distances from the eye (metres).
const float SWELL_SHOWS = 2.4;
const vec2 SWELL_SHOWS_FROM = vec2(50.0, 160.0);
// How far the lines up a wave's face tilt it, and how steeply the grooves tilt the lip where it bends over.
const float FACE_LINES_TILT = 0.8;
const float LIP_GROOVES = 1.1;
// A face is glassier than the sea round it: the wave draws its water up and stretches it smooth. Of the open sea's ripples
// this share is left where the water slopes by the second number (the tangent of its angle), and all of them where it
// slopes by the first. (Lowered by a fifth on a steep face, they covered it with short dark strokes, all of a size: combed
// fur.)
const float SEA_RIPPLES_LEFT_ON_FACES = 0.40;
const vec2 RIPPLES_STRETCHED_FROM = vec2(0.0, 0.8);
// How much steeper than flat water a face must be for ripples of its own to begin, and to be all there; and how little of
// them is left in a calm.
const vec2 FACE_RIPPLES_FROM = vec2(0.02, 0.12);
const float FACE_RIPPLES_IN_A_CALM = 0.45;

// How the swell shows from afar, as dark lines coming in: it tilts the water by a few hundredths only, but every
// ripple riding on it is steeper on its front and lower on its back, and the eye takes them all together for the
// water's tilt. So for what the surface mirrors, the far swell is steeper than it stands.
float swellSteeper = SWELL_SHOWS * smoothstep(SWELL_SHOWS_FROM.x, SWELL_SHOWS_FROM.y, cameraDistance)
  * (1.0 - smoothstep(0.01, 0.08, 1.0 - waveNormal.y));
vec3 shownNormal = normalize(vec3(waveNormal.x, 0.0, waveNormal.z) * (1.0 + swellSteeper) + vec3(0.0, waveNormal.y, 0.0));
// On steep water - a wave's face, the lip - they are joined by fine lines running up the face, which tilt it to one
// side and the other along the wave's length.
vec2 alongWave = vec2(-waveNormal.z, waveNormal.x) / max(length(waveNormal.xz), 1e-3);
float seasRipplesLeft = mix(1.0, SEA_RIPPLES_LEFT_ON_FACES,
  smoothstep(RIPPLES_STRETCHED_FROM.x, RIPPLES_STRETCHED_FROM.y, length(waveNormal.xz) / max(abs(waveNormal.y), 0.05)));
vec2 ripplesOnSlope = surfaceSlope * seasRipplesLeft - alongWave * faceLine * FACE_LINES_TILT * steep;
ripplesOnSlope += vec2(-xz.y, xz.x) / max(distanceFromCentre, 1e-3) * lipGroove * LIP_GROOVES;
float isFace = 0.0;
float onShore = 0.0;
#ifdef WATER_STANDS_STEEP
onShore = ofShore(metresOffBeach);
isFace = smoothstep(FACE_RIPPLES_FROM.x, FACE_RIPPLES_FROM.y, steep);
ripplesOnSlope += faceRipplesSlope * mix(1.0, SHORE_FACE_RIPPLES, onShore) * isFace * mix(FACE_RIPPLES_IN_A_CALM, 1.0, min(ruffling, 1.0));
#endif
vec3 rippleTiltsBy = vec3(-ripplesOnSlope.x, 0.0, -ripplesOnSlope.y);
float shadedByRipples = 0.0;
#ifdef WATER_STANDS_STEEP
// (A ripple tilts the surface it lies on: on a steep face, up and down as much as to and fro.)
float leansBy = length(waveNormal.xz);
vec2 downhill = waveNormal.xz / max(leansBy, 1e-3);
float ripplesUpFace = dot(ripplesOnSlope, downhill);
vec3 downTheFace = vec3(downhill.x * waveNormal.y, -leansBy, downhill.y * waveNormal.y);
vec3 tiltsOnFace = -(vec3(alongWave.x, 0.0, alongWave.y) * dot(ripplesOnSlope, alongWave) + downTheFace * ripplesUpFace);
rippleTiltsBy = mix(rippleTiltsBy, tiltsOnFace, smoothstep(0.05, 0.2, leansBy));
shadedByRipples = ripplesUpFace * smoothstep(0.1, 0.5, steep);
#endif
vec3 normal = normalize(shownNormal + rippleTiltsBy);
// (A ripple whose far side is out of the eye's sight is not seen: what is seen there is the next one's brow, all but edge on.
// Turned round to face the eye, as the underside of a lip is, such dots mirrored anything: dark specks in rows.)
bool isUnderside = isUndersideOfLip(shownNormal, towardsCamera);
if (isUnderside) {
  if (dot(normal, towardsCamera) < 0.0) normal = -normal;
} else {
  normal = normalize(normal + towardsCamera * max(EDGE_ON - dot(normal, towardsCamera), 0.0));
}
