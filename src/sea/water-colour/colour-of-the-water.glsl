// The colour of the water itself: by its depth (water-veil.glsl has the rule), with the light that comes through a wave, and
// lighter and darker by how it leans and by what is in it.
//
// Goes by looking-through.glsl, surface-tilt.glsl, wave-face.glsl, wind-on-water.glsl, ripples.glsl and lying-foam.glsl.
// Sets waterColour.

// The light that comes through a wave from behind it, and how much of each colour a metre of the wave takes from it. (It has
// come a longer way through the water than straight across: more of its red is gone. Photographs of waves lit from behind:
// crest OKLCH lightness 0.60 to 0.67, chroma 0.07 to 0.10, hue 156 to 191; the body below it lightness 0.41 to 0.46. Bluer
// than that, it looked dyed.)
const vec3 LIGHT_BEHIND_WAVE = vec3(0.25, 0.50, 0.41);
const vec3 TAKEN_THROUGH_WAVE = vec3(1.3, 0.26, 0.32);
// How bright that light is with the sun behind the eye, and looking straight towards the sun.
const float LIGHT_THROUGH_DIM = 0.75;
const float LIGHT_THROUGH_GLOW = 1.06;
// It comes and goes in patches, for no wave is one thickness along its length: by so much. (Even, it was a painted band.)
const float LIGHT_THROUGH_PATCHY = 1.1;
// How much brighter the water is on a slope turned full to the sun than on one edge on to it.
const float SUN_ON_SLOPES = 0.6;
// How a ripple shows in the water's own colour, by which way it leans: its near side, turned to the eye, is looked into along
// more water and is deeper and darker, its far side paler; and the side turned to the sun takes in more of its light. (By how
// high the water stood, crests light and troughs dark, a sea in wind was moss: blotches with no side to them.)
const float DEEPER_THROUGH_NEAR_SIDES = 0.55;
const float LIGHTER_TO_THE_SUN = 0.30;
const float RIPPLES_SHADE_AT_MOST = 0.35;
// How much the lines up a wave's face shade it; and how much its own ripples show in it, lighter and darker, by the light
// that each bends towards the eye or away, for each unit of their slope.
const float FACE_LINES_SHADE = 0.2;
const float FACE_RIPPLES_SHADE = 0.42;
// Water full of bubbles where waves have just broken.
const vec3 AERATED_WATER = vec3(0.58, 0.82, 0.84);

// (The lagoon's water is coloured as any other water of its depth is: only the wind treats it differently.)
float ofFace = smoothstep(FACE_STANDS_FROM.x, FACE_STANDS_FROM.y, steep);
vec3 waterColour = waterBodyColour(seenDepth,
  mix(1.0, mix(FACE_LIT_OFF_FLOOR, SHORE_FACE_LIT_OFF_FLOOR, onShore), ofFace),
  SCATTERED_IN_FACE * ofFace * mix(1.0, SHORE_FACE_SCATTERS, onShore));
// (the light behind a wave, seen through it: pale through a sheet, cyan through a metre of water)
if (lightThrough > 0.0) {
  float thicknessHere = pathInLift * (1.0 + LIGHT_THROUGH_PATCHY * (blotchesLarge + blotchesMedium - 1.0))
    + LIGHT_THROUGH_PATCHY * 0.25 * blotchesLarge;
  vec3 throughWave = asOnScreen(LIGHT_OF_THE_DEEP
    + mix(LIGHT_BEHIND_WAVE, LIGHT_BEHIND_SHORE_WAVE, onShore) * exp(-max(thicknessHere, 0.0) * TAKEN_THROUGH_WAVE));
  // (It is the sun's light: looked at towards the sun the wave glows with it, and with the sun behind the eye it
  // is dimmer.)
  float towardsTheSun = clamp(0.5 - 0.5 * dot(towardsCamera, uSunDirection), 0.0, 1.0);
  throughWave *= mix(LIGHT_THROUGH_DIM, LIGHT_THROUGH_GLOW, towardsTheSun);
  waterColour = mix(waterColour, throughWave, lightThrough);
}
waterColour *= 1.0 + clamp(FACE_RIPPLES_SHADE * shadedByRipples, -0.34, 0.34);
// The sun lights the water through its surface: a slope turned to the sun takes in more of it than flat water
// does and one turned away less, which is what shows a swell's shape from above. (Not a breaking wave's face:
// that is lit through its back as much as its front.)
float sunOnSlope = clamp(dot(shownNormal, uSunDirection) - uSunDirection.y, -0.45, 0.35);
waterColour *= 1.0 + SUN_ON_SLOPES * sunOnSlope * uDaylight * (1.0 - smoothstep(0.04, 0.3, steep));
// (the lines up a face are ridges of water: a little thicker and thinner, so a little darker and lighter)
waterColour *= 1.0 + FACE_LINES_SHADE * faceLine * steep;
waterColour *= 1.0 - SHORE_FACE_SHADE * ofFace * onShore;
waterColour *= 0.96 + 0.09 * slick;
float ripplesShade = dot(surfaceSlope, DEEPER_THROUGH_NEAR_SIDES * towardsCamera.xz - LIGHTER_TO_THE_SUN * uDaylight * uSunDirection.xz);
waterColour *= 1.0 + clamp(ripplesShade, -RIPPLES_SHADE_AT_MOST, RIPPLES_SHADE_AT_MOST) * seasRipplesLeft;
// Aerated water: where waves have just broken the water is full of bubbles and turns pale and milky.
waterColour = mix(waterColour, AERATED_WATER, clamp(bubblesInWater * 0.8, 0.0, 0.72));
waterColour *= waterInThisLight(uDaylight, NIGHT);
