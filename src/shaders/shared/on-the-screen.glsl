// The last thing done to a colour that goes onto the screen: light and dark a little further apart, and every colour
// a little stronger. The whole picture is judged so, and each shader that draws onto the screen ends with it. (The page's
// style sheet did it, as a filter over the canvas, for which the browser put the whole screen together once more on the
// graphics card in every frame: 25 December 2026.)
// THE RULE: a shader of our own that draws onto the screen ends with one of these three, once, and one that draws
// into a picture to be read later with none. (three.js's own materials have it from their fog: sea/water-as-fog.ts.)
// Whatever is laid half clear over something else comes out the same as if the two had been mixed first. What is
// added to what is behind it is given by the second of these, and what multiplies it by the third.
const float FURTHER_APART = 1.07;   // about the middle, 0.5
const float STRONGER = 1.14;   // away from the grey as light
const vec3 GREY_IS = vec3(0.213, 0.715, 0.072);

vec3 onTheScreen(vec3 colour) {
  colour = clamp((clamp(colour, 0.0, 1.0) - 0.5) * FURTHER_APART + 0.5, 0.0, 1.0);
  return mix(vec3(dot(colour, GREY_IS)), colour, STRONGER);
}

vec3 addedOnTheScreen(vec3 light) {
  light *= FURTHER_APART;
  return mix(vec3(dot(light, GREY_IS)), light, STRONGER);
}

// (Exact over ground that is middling light; over paler and darker ground within a step or two of 255.)
const float SHADE_TAKES_MORE = 0.075;
vec3 multipliedOnTheScreen(vec3 shade) {
  return shade - SHADE_TAKES_MORE * (1.0 - shade);
}
