// The veil of spray along the top of white water (spray-veil.vert.glsl): torn by the picture of the billows themselves,
// the more the higher up, until only shreds and drops of it are left.
// Needs uDaylight and uNight (the light of the hour), uUnderWater, uTime and uBillows.
uniform float uDaylight;
uniform float uNight;
uniform float uUnderWater;    // 1 while the eye is under water
uniform float uTime;
uniform sampler2D uBillows;    // the billows of white water (billows-picture.ts)
varying float vUpVeil;
varying float vThick;
varying vec2 vOnVeil;

#include "../shaders/shared/turns"
#include "foam-in-this-light"

// The picture goes so many times round the atoll, and so many times to a metre up, for the veil's shreds and for the
// drops in them; and they fly up so many metres a second.
const vec2 SHREDS = vec2(520.0 / FULL_TURN, 0.21);
const vec2 DROPS = vec2(3300.0 / FULL_TURN, 1.45);
const float FLIES_UP = 0.9;
// The veil is clear where its pattern lies under a mark, which rises from the first of these at its root to the second
// at its top, and is at its thickest so far above the mark.
const vec2 VEIL_TORN = vec2(0.10, 0.76);
const float VEIL_THICKENS_OVER = 0.62;
const float VEIL_THICKEST = 0.82;
// (It comes in over so much of its height, or its root would be a line along the mass.)
const float VEIL_COMES_IN = 0.3;
// Thin spray lets the sea and the sky through and is bluer for it.
const vec3 THIN_SPRAY = vec3(0.84, 0.92, 0.96);

void main() {
  float flown = uTime * FLIES_UP;
  float shreds = texture2D(uBillows, vec2(vOnVeil.x, vOnVeil.y - flown) * SHREDS).a;
  float drops = texture2D(uBillows, vec2(vOnVeil.x, vOnVeil.y - 1.6 * flown) * DROPS).a;
  float mark = mix(VEIL_TORN.x, VEIL_TORN.y, vUpVeil) + 0.4 * (1.0 - vThick);
  float thickHere = smoothstep(0.0, VEIL_THICKENS_OVER, 0.65 * shreds + 0.35 * drops - mark);
  float alpha = VEIL_THICKEST * thickHere * min(vThick, 1.0) * smoothstep(0.0, VEIL_COMES_IN, vUpVeil)
    * (1.0 - smoothstep(0.75, 1.0, vUpVeil)) * (1.0 - uUnderWater);
  // (0.004 is about one step of 8-bit colour: nothing that could be seen is dropped)
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(foamInThisLight(uDaylight, uNight) * mix(THIN_SPRAY, vec3(1.0), thickHere), alpha);
}
