// The picture of ripples (ripples-picture.ts) and how it is read: at three sizes, each on a way of its own, and once more
// very large, for the longest waves of the wind and for its gusts. The readings are made in ripples.glsl; how strong each
// is, is wind-on-water.glsl's.

// The three sizes, large, medium and small: so many times a metre. And the fourth.
const vec3 RIPPLES_A_METRE = vec3(0.0245, 0.079, 0.251);
const float LONG_RIPPLES_A_METRE = 0.004;

// Each wave in a reading runs its own way, and rises and falls by so many radians a second, as real waves of the length
// that shows most in it do (large, medium, small, and the longest). Each reading as a whole goes with the wind by so much
// of itself a second, a few centimetres, as the wind drags the top of the water along. (That drift was once all they had,
// and twenty-five times as fast: the whole sea slid one way, like a river.)
const vec4 RIPPLES_TURN = FULL_TURN * vec4(0.350, 0.716, 1.273, 0.159);
const vec4 RIPPLES_A_SECOND = vec4(0.002, 0.004, 0.008, 0.001);
// They do not all rise and fall together: it is so many radians further on here than there, in soft blotches far wider
// than the ripples. (By blotches of their own size, the ripples ran along the blotches' edges in dark squiggles.)
const float RIPPLES_OUT_OF_STEP = 4.0;
// (The large go 15 degrees to one side of the wind. The shorter a sea's waves, the more of them run well to either side
// of it: the medium 60 to the other, the small 50 to the first.)
const vec2 LARGE_RIPPLES_WAY = vec2(WIND_DIR.x * 0.966 - WIND_DIR.y * 0.259, WIND_DIR.x * 0.259 + WIND_DIR.y * 0.966);
const vec2 MEDIUM_RIPPLES_WAY = vec2(WIND_DIR.x * 0.500 + WIND_DIR.y * 0.866, -WIND_DIR.x * 0.866 + WIND_DIR.y * 0.500);
const vec2 SMALL_RIPPLES_WAY = vec2(WIND_DIR.x * 0.643 - WIND_DIR.y * 0.766, WIND_DIR.x * 0.766 + WIND_DIR.y * 0.643);
const vec2 LONG_RIPPLES_WAY = vec2(WIND_DIR.x * 0.982 + WIND_DIR.y * 0.187, -WIND_DIR.x * 0.187 + WIND_DIR.y * 0.982);
// (To the nearest thousandth, so that after so many seconds each has run a whole number of rounds, and the clock may be
// wrapped there.)
const float RIPPLES_REPEAT = 1000.0;

// The higher the water stands the steeper it is, and the lower the flatter: crests are narrow and troughs broad.
const float RIPPLES_CRESTS_SHARP = 3.0;
const float RIPPLES_TROUGHS_FLAT = 0.2;

// For an eye under water every size of them is read so many halvings smoother than the card would. (The window ends where a
// slope passes one bound: with the finest waves of each reading in it, every patch of sky had a torn hem with a bright
// thread along it, which was another on every frame. In photographs the patches are long and liquid.)
#ifdef WATER_SEEN_FROM_BELOW
const float RIPPLES_SMOOTHER = 1.7;
#else
const float RIPPLES_SMOOTHER = 0.0;
#endif
// How many metres to its breadth a dot of the screen counts for along the view (dotOfSeaAcross).
const float RIPPLES_READ_ALONG = 4.0;

// The ripples as they are at a moment, from a reading of their picture (ripples-picture.ts), `turned` radians on: (the
// slope, along the way of the reading and to its left; how high the water stands).
vec3 ripplesAt(vec4 heldTwice, float turned) {
  vec4 waves = heldTwice - 0.5;
  vec2 slope = cos(turned) * waves.rg + sin(turned) * waves.ba;
  float stands = cos(turned) * waves.b - sin(turned) * waves.r;
  return vec3(slope * max(1.0 + RIPPLES_CRESTS_SHARP * stands, RIPPLES_TROUGHS_FLAT), stands);
}

// A place, or a slope, as a picture laid along `way` (of unit length) has it, along that way and to its left; and back.
vec2 alongAndLeft(vec2 place, vec2 way) {
  return vec2(dot(place, way), dot(place, vec2(-way.y, way.x)));
}
// Where a reading is made: on its own way over the sea, and gone along with the wind.
vec2 onRipples(vec2 xz, vec2 way, float aMetre, float aSecond, float time) {
  return alongAndLeft(xz, way) * aMetre - vec2(time * aSecond, 0.0);
}
vec2 backFromAlongAndLeft(vec2 onPicture, vec2 way) {
  return onPicture.x * way + onPicture.y * vec2(-way.y, way.x);
}

// How many metres of the sea a dot of the screen is across. (Along the view a dot is long, but the ripples' picture is read
// by as much of its breadth: ripples-picture.ts's mostAnisotropy.)
float dotOfSeaAcross(vec2 stepX, vec2 stepY) {
  return max(min(length(stepX), length(stepY)), max(length(stepX), length(stepY)) / RIPPLES_READ_ALONG);
}
