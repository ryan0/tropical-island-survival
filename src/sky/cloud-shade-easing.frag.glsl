// The clouds' shadows as they are shown: laid over what was shown a frame ago, by a share, so that the map
// follows the one being drawn (cloud-shade.frag.glsl) and never jumps to it.
//
// Needs
//   uShadeDrawn    the shadows as last drawn
//   uPictureSize   the size of both maps, in dots
//   uShare         how far to go towards them, 0 to 1

uniform sampler2D uShadeDrawn;
uniform vec2 uPictureSize;
uniform float uShare;

void main() {
  gl_FragColor = vec4(texture2D(uShadeDrawn, gl_FragCoord.xy / uPictureSize).rgb, uShare);
}
