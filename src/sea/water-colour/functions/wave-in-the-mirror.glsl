// The big wave that comes in is mirrored in the water before it: its face dark, its white water in pale streaks. The
// mirrored ray meets its front, which stands so many of its heights ahead of its crest, clear and white, and so many
// heights up at most; above that it meets the sky.
const vec2 MIRRORED_FRONT_AHEAD = vec2(0.7, 1.3);
const vec2 MIRRORED_WAVE_TOP = vec2(0.8, 1.05);
// The ripples too fine to draw smear its top over this share of its height, and so much more for each metre before it.
const vec2 MIRRORED_WAVE_SMEARS = vec2(0.3, 0.06);
// It is mirrored whole within so many metres of its crest, and not at all beyond (there the next wave's water begins);
// and a wave this high in metres, and wholly at the second.
const vec2 MIRRORS_WAVE_WITHIN = vec2(13.0, 22.0);
const vec2 MIRRORS_WAVE_OF = vec2(0.3, 0.8);
// Its face is coloured as so many metres of water are, at its foot and at its crest; and its white is lit by so much.
const vec2 MIRRORED_FACE_DEPTH = vec2(9.0, 3.0);
const float MIRRORED_WHITE_LIT = 0.7;

#ifdef WATER_STANDS_STEEP
// What the water before the big wave mirrors of it, along a ray (`mirrored`, of unit length): its colour, and how much of
// what the ray meets it is. `outwards` is the way from the atoll's centre, whence the wave comes.
vec4 waveInTheMirror(vec3 mirrored, vec2 outwards) {
  float height = vWaveAhead.y;
  float white = vWaveAhead.z;
  float toItsFront = vWaveAhead.x - mix(MIRRORED_FRONT_AHEAD.x, MIRRORED_FRONT_AHEAD.y, white) * height;
  float towardsIt = dot(mirrored.xz, outwards);
  float meetsAt = mirrored.y * max(toItsFront, 0.0) / max(towardsIt, 0.05);
  float top = max(mix(MIRRORED_WAVE_TOP.x, MIRRORED_WAVE_TOP.y, white) * height, 0.1);
  float smears = MIRRORED_WAVE_SMEARS.x * top + MIRRORED_WAVE_SMEARS.y * max(toItsFront, 0.0);
  float meetsIt = (1.0 - smoothstep(top - smears, top + smears, meetsAt))
    * smoothstep(0.05, 0.3, towardsIt) * smoothstep(-0.3, 1.0, toItsFront)
    * (1.0 - smoothstep(MIRRORS_WAVE_WITHIN.x, MIRRORS_WAVE_WITHIN.y, vWaveAhead.x))
    * smoothstep(MIRRORS_WAVE_OF.x, MIRRORS_WAVE_OF.y, height) * smoothstep(0.0, 0.8, vWaveAhead.w);
  float upIt = clamp(meetsAt / top, 0.0, 1.0);
  vec3 face = waterBodyColour(mix(MIRRORED_FACE_DEPTH.x, MIRRORED_FACE_DEPTH.y, upIt), FACE_LIT_OFF_FLOOR,
    SCATTERED_IN_FACE) * waterInThisLight(uDaylight, NIGHT);
  vec3 whiteWater = foamInThisLight(uDaylight, NIGHT) * whiteWaterLight(MIRRORED_WHITE_LIT, upIt,
    sunIsBehind(mirrored.xz, uSunDirection, NIGHT));
  return vec4(mix(face, whiteWater, white), meetsIt);
}
#endif
