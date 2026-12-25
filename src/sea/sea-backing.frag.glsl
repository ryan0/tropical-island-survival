// What shows through a crack between two of the sea's sheets: the picture of what is under the sea, straight
// behind the crack (sea-backing.ts).

uniform sampler2D uUnderWaterPicture;
uniform vec2 uDotOfPicture;

void main() {
  vec4 held = texture2D(uUnderWaterPicture, gl_FragCoord.xy * uDotOfPicture);
  // (Where the picture holds nothing, past the last of the ground, this draws nothing either: the sky is behind
  // such a crack, as it was.)
  if (held.a > 0.995) discard;
  gl_FragColor = vec4(held.rgb, 1.0);
}
