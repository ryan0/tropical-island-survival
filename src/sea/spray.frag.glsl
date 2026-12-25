// Spray: a handful of droplets, or a puff of mist, on each point sprite.
// Needs uDaylight and uNight (the light of the hour, which every shader shares), and from spray.vert.glsl vOpacity (the
// sprite's opacity), vIsMist (1 for mist, 0 for droplets) and vOwnNumber (a number of the sprite's own, 0 to 1).
uniform float uDaylight;
uniform float uNight;
varying float vOpacity;
varying float vIsMist;
varying float vOwnNumber;
varying float vDotsAcross;

#include "foam-in-this-light"
#include "../shaders/shared/noise"
#include "../shaders/shared/on-the-screen"

// A sprite of droplets has this many cells to a side, each with at most one droplet somewhere in it, no wider than so
// much of the cell.
// (Spray is drops of a millimetre or so, seen together as a fine haze: with four cells to a side each was a white
// disc, and a wave threw up snow.)
const float DROPLET_CELLS = 11.0;
// (and fewer the smaller it is on the screen, so that each cell is so many dots wide at the least: where a drop filled
// its cell there was no room for it to lie to one side, and a far handful was a grid)
const float DROPLET_CELL_DOTS = 5.0;
const float DROPLET_WIDEST = 0.34;
// One that would be narrower on the screen than this many dots is drawn that wide, and the fainter for it: drawn as it
// was, a far handful was a square of single hard dots.
const float DROPLET_DOTS_AT_LEAST = 1.3;
// A puff of mist is torn: its pattern has this many lumps across it, and it is clear below the first of these numbers
// of the pattern, at its thickest above the second.
const float MIST_LUMPS = 4.5;
const vec2 MIST_TORN = vec2(0.25, 0.75);

float dropletsHere(vec2 place) {
  float cells = clamp(floor(vDotsAcross / DROPLET_CELL_DOTS), 2.0, DROPLET_CELLS);
  vec2 cell = floor(place * cells);
  vec2 own = cell + vOwnNumber * vec2(37.0, 91.0);
  vec2 lies = vec2(hash(own), hash(own + 13.7));
  // (one cell in two is empty, and they thin out towards the edge, so that no handful is a square of dots)
  float wide = DROPLET_WIDEST * max(1.6 * hash(own + 5.1) - 0.6, 0.02);
  float drawnWide = clamp(DROPLET_DOTS_AT_LEAST * cells / max(vDotsAcross, 1.0), wide, 0.5);
  vec2 inCell = fract(place * cells) - mix(vec2(drawnWide), vec2(1.0 - drawnWide), lies);
  float thinned = wide * wide / (drawnWide * drawnWide);
  return thinned * (1.0 - smoothstep(0.4 * drawnWide, drawnWide, length(inCell))) * (1.0 - smoothstep(0.15, 0.5, length(place - 0.5)));
}

float mistHere(vec2 place) {
  vec2 from = place * MIST_LUMPS + vOwnNumber * vec2(41.0, 23.0);
  float lumps = 0.65 * noise(from) + 0.35 * noise(from * 2.3 + 7.0);
  return smoothstep(MIST_TORN.x, MIST_TORN.y, lumps) * (1.0 - smoothstep(0.08, 0.5, length(place - 0.5)));
}

void main() {
  float alpha = (vIsMist > 0.5 ? mistHere(gl_PointCoord) : dropletsHere(gl_PointCoord)) * vOpacity;
  // (0.004 is about one step of 8-bit colour: nothing that could be seen is dropped)
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(onTheScreen(foamInThisLight(uDaylight, uNight)), alpha);
}
