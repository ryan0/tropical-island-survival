// One puff of the cloud a breaking wave throws up (surf-cloud.vert.glsl), from the picture of puffs that were worked out as
// things with depth (surf-puffs.ts). It is thinner the older it is, as spray that spreads is: its edges go first, and its
// middle last.
// Needs uDaylight and uNight (the light of the hour), uUnderWater, uSurfPuffs and uBillows.
uniform float uDaylight;
uniform float uNight;
uniform float uUnderWater;    // 1 while the eye is under water
uniform sampler2D uSurfPuffs;
uniform sampler2D uBillows;
varying vec2 vOnPicture;
varying vec4 vPuff;
varying vec4 vLitFrom;
varying float vSunBehind;
varying float vHeightsUp;

#include "foam-in-this-light"
#include "white-water-light"
#include "../shaders/shared/noise"
#include "../shaders/shared/on-the-screen"

// The picture holds so many puffs side by side (surf-cloud.vert.glsl).
const float PUFFS_IN_PICTURE = 8.0;
// How dense a puff is when it is thrown and when it is gone, against the picture's own.
const vec2 PUFF_DENSITY = vec2(1.9, 0.35);
// How far above the water a puff comes in, in the wave's heights, or the sea would cut it along a line.
const vec2 CLEAR_OF_WATER = vec2(-0.20, 0.04);
// (and that line is ragged, by its drops and by the puff's lumps: white water ends in a splash, not at an edge)
const vec2 FOOT_RAGGED = vec2(0.24, 0.40);
// Spray has no soft edge: where a puff is thin it is drops, that hide as much together as the soft edge would. They are
// lumps of a pattern, so many dots of the screen wide, near the eye and far off, but no more and no fewer than so many
// across a puff; and each comes in over so much of the pattern.
const float SPECK_DOTS = 1.9;
const vec2 SPECKS_ACROSS = vec2(14.0, 260.0);
const float SPECKS_CRISP = 0.13;
// They are only where a puff hides less than between these; over the cloud's top, between these of the wave's heights;
// and on a puff's upper side. (All round every puff, they drew its outline within the cloud.) The froth on a falling
// lip's edge is nothing else. And so much of the haze among them is left.
const vec2 SPECKS_WHERE_THIN = vec2(0.45, 0.85);
const vec2 SPECKS_AT_HEIGHT = vec2(0.62, 1.10);
const vec2 SPECKS_ON_UPPER_SIDE = vec2(0.40, 0.70);
const float SPECKS_LEAVE_HAZE = 0.35;
// At a puff's foot, below these of the wave's heights, it is all drops, and they stand clear in the light, by so much.
const vec2 SPECKS_AT_FOOT = vec2(-0.04, 0.08);
const float FOOT_DROPS_LIT = 0.45;
// Froth and mist are so much wider than high, and their drops are round.
const float DRAWN_OUT = 1.6;
// The pattern is seldom near nought or one: above the first of these lies hardly any of it, above the second nearly all.
const vec2 SPECKS_PATTERN = vec2(0.88, 0.22);
// They are in its light as well, by so much: white water is grainy all through.
const float GRAIN = 0.38;
// Between the size of a puff and of a drop it is clots, with hollows between them: the billows' picture (billows-picture.ts),
// so many times across a puff, in its light by so much; and about how open that picture is.
const float CLOTS_ACROSS = 1.15;
const float CLOTS = 0.85;
const float CLOTS_USUAL = 0.62;
// The same hollows bite into a puff where it is thin, all but whole between these. (With a soft round edge each burst was a
// pom-pom. Its drops stay as fine as they are: gathered in the clots, they were flat flakes.)
const vec2 CLOTS_BITE = vec2(0.45, 0.80);
const float THICK_HOLDS = 0.55;
// How much less light comes back to the eye from the middle of a puff than from its edge.
const float MIDDLE_DARKER = 0.08;

// The cloud's edge lets the sun behind it through between these of the wave's heights.
const vec2 SHINES_THROUGH_AT = vec2(0.70, 1.05);

// The pattern of drops at a place on a puff, 0 to 1 across it.
float specksAt(vec2 onPuff) {
  // (The pattern is laid at the two sizes, each twice the other, that the size wanted falls between, and the two are
  // blended: so it does not swim as the eye comes nearer.)
  float across = clamp(1.0 / max(SPECK_DOTS * fwidth(onPuff.y), 1e-4), SPECKS_ACROSS.x, SPECKS_ACROSS.y);
  float finer = ceil(log2(across));
  return mix(noise(onPuff * exp2(finer)), noise(onPuff * exp2(finer - 1.0)), finer - log2(across));
}

// How much a puff hides where it is told to hide so much, as the drops it is there.
float asSpecks(float pattern, float hides) {
  float over = mix(SPECKS_PATTERN.x, SPECKS_PATTERN.y, sqrt(clamp(hides, 0.0, 1.0)));
  return smoothstep(over - SPECKS_CRISP, over + SPECKS_CRISP, pattern);
}

void main() {
  vec4 puff = texture2D(uSurfPuffs, vOnPicture);
  float density = mix(PUFF_DENSITY.x, PUFF_DENSITY.y, vPuff.y) * vPuff.x;
  float covers = 1.0 - pow(max(1.0 - puff.r, 0.002), density);
  vec2 onPuff = vec2(vOnPicture.x * PUFFS_IN_PICTURE, vOnPicture.y);
  float specks = specksAt(onPuff * vec2(1.0 + DRAWN_OUT * vPuff.w, 1.0));
  // (each puff in the picture has a place of its own in that one, or their clots would lie on each other)
  float clots = texture2D(uBillows, vec2(onPuff.x, onPuff.y + 0.23 * floor(onPuff.x)) * CLOTS_ACROSS).a - CLOTS_USUAL;
  covers *= mix(smoothstep(CLOTS_BITE.x, CLOTS_BITE.y, clots + CLOTS_USUAL + THICK_HOLDS * covers), 1.0, vPuff.w);
  float overWater = vHeightsUp + FOOT_RAGGED.x * (specks - 0.5) + FOOT_RAGGED.y * (puff.b - 0.5);
  float alpha = covers * smoothstep(CLEAR_OF_WATER.x, CLEAR_OF_WATER.y, overWater) * (1.0 - uUnderWater);
  float atFoot = 1.0 - smoothstep(SPECKS_AT_FOOT.x, SPECKS_AT_FOOT.y, vHeightsUp);
  float ofSpecks = (1.0 - SPECKS_LEAVE_HAZE) * (1.0 - smoothstep(SPECKS_WHERE_THIN.x, SPECKS_WHERE_THIN.y, alpha))
    * smoothstep(0.0, 0.03, alpha)
    * max(smoothstep(SPECKS_AT_HEIGHT.x, SPECKS_AT_HEIGHT.y, vHeightsUp)
      * smoothstep(SPECKS_ON_UPPER_SIDE.x, SPECKS_ON_UPPER_SIDE.y, onPuff.y), max(vPuff.w, atFoot));
  alpha = mix(alpha, asSpecks(specks, alpha), ofSpecks);
  // (0.004 is about one step of 8-bit colour: nothing that could be seen is dropped)
  if (alpha < 0.004) discard;
  float lit = dot(vec4(puff.gba, 1.0 - MIDDLE_DARKER * puff.r), vLitFrom) + GRAIN * (specks - 0.5) + CLOTS * clots + FOOT_DROPS_LIT * atFoot;
  // (With the sun behind the wave its thin top edge has the light through it, and is all that shines.)
  float throughEdge = (1.0 - covers) * smoothstep(SHINES_THROUGH_AT.x, SHINES_THROUGH_AT.y, vHeightsUp);
  gl_FragColor = vec4(onTheScreen(foamInThisLight(uDaylight, uNight)
    * whiteWaterLight(lit, max(vHeightsUp, 0.0) + vPuff.z, vSunBehind * (1.0 - throughEdge))), alpha);
}
