// Spray (spray-droplets.ts), one point sprite for each handful of droplets or puff of mist: its size in pixels from its
// size and its distance.
// Needs the attributes aSize (how big it is across), aAlpha (how strongly it shows, 0..1) and aOwnNumber (a number of
// its own, 0..1), and the uniform uPixelsPerMetre: how many pixels a metre spans at a metre away.
attribute float aSize;
attribute float aAlpha;
attribute float aOwnNumber;
uniform float uPixelsPerMetre;
varying float vOpacity;
varying float vIsMist;
varying float vOwnNumber;
varying float vDotsAcross;

// Sprites at least this big across are mist, and smaller ones droplets.
const float MIST_SIZE = 0.3;
// A handful of droplets is this many times as wide as one, so that each looks the size it was given.
const float HANDFUL = 6.0;
// Close to the eye both fade out, between these distances: a puff would cover much of the view, and a droplet would
// be a great soft disc.
const vec2 MIST_FADES = vec2(1.5, 9.0);
const vec2 DROPLETS_FADE = vec2(3.0, 16.0);
// No sprite is drawn bigger than this, in pixels across.
const float MAX_SPRITE_PIXELS = 240.0;

void main() {
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  float distanceAhead = -viewPosition.z;

  vIsMist = step(MIST_SIZE, aSize);
  vOwnNumber = aOwnNumber;
  vOpacity = aAlpha * mix(smoothstep(DROPLETS_FADE.x, DROPLETS_FADE.y, distanceAhead),
    smoothstep(MIST_FADES.x, MIST_FADES.y, distanceAhead), vIsMist);

  // (the distance is kept from 0.2 m, so that a sprite at the camera does not divide by nothing)
  float across = aSize * mix(HANDFUL, 1.0, vIsMist);
  gl_PointSize = min(across * uPixelsPerMetre / max(distanceAhead, 0.2), MAX_SPRITE_PIXELS);
  vDotsAcross = gl_PointSize;
  gl_Position = projectionMatrix * viewPosition;
}
