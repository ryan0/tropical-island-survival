// The parts of the night sky that the dome draws (sky.frag.glsl): the Milky Way, shooting stars and the moon.
// `direction` is a unit vector from the eye; `moonUp` is how much of its light the moon gives at its height, 0 to 1.
//
// Needs FULL_TURN (turns.glsl), hash (noise.glsl), and of sky.frag.glsl's defines and uniforms: MILKY_WAY_REACHES,
// MILKY_WAY_COLOUR, MILKY_WAY_LOST_TO_MOONLIGHT, MOON_RADIUS, SKY_POLE; uTime, uNight, uMoonDirection, uSkyTurn, uMilkyWay
// and uMoonFace.

const vec3 SHOOTING_STAR_COLOUR = vec3(1.0, 0.95, 0.8);
const vec3 MOON_COLOUR = vec3(0.92, 0.95, 1.0);
// The moon's disc: how wide its soft edge is, and how much darker its limb is than its middle.
const float MOON_EDGE = 0.003;
const float MOON_LIMB_DARKER = 0.16;
// The disc is drawn in full from this far into the night (uNight, 0 day to 1 night).
const float MOON_SHOWS_BY_NIGHT = 0.2;
const vec3 MOON_GLOW_COLOUR = vec3(0.20, 0.26, 0.42);
// What a full moon's light adds to the air of the sky towards the moon; less away from it.
const vec3 MOONLIT_AIR = vec3(0.020, 0.030, 0.062);

// Its picture is laid out in the galaxy's frame, which turns with the stars; across it, the galactic longitude; up
// it, the sine of the galactic latitude. A full moon up all but washes it out.
vec3 milkyWay(vec3 direction, float moonUp) {
  vec3 inGalaxy = direction * uSkyTurn;
  float alongGalaxy = atan(inGalaxy.y, inGalaxy.x + 1e-6) / FULL_TURN + 0.5;
  float acrossGalaxy = 0.5 + 0.5 * inGalaxy.z / MILKY_WAY_REACHES;
  float glow = texture2D(uMilkyWay, vec2(alongGalaxy, acrossGalaxy)).r;
  float clearOfHorizon = smoothstep(0.0, 0.25, direction.y);
  float shows = uNight * clearOfHorizon * (1.0 - MILKY_WAY_LOST_TO_MOONLIGHT * moonUp);
  return MILKY_WAY_COLOUR * glow * shows;
}

// A new one every 1/0.12 s, seen only for the first sixth of that (age 0 to 1).
vec3 shootingStar(vec3 direction) {
  float clock = uTime * 0.12;
  float number = floor(clock);
  float age = fract(clock) * 6.0;
  float startX = hash(vec2(number, 1.0)) - 0.5;
  float startY = 0.45 + 0.4 * hash(vec2(number, 2.0));
  float startZ = hash(vec2(number, 3.0)) - 0.5;
  vec3 startsAt = normalize(vec3(startX, startY, startZ));
  float travelX = hash(vec2(number, 4.0)) - 0.5;
  float travelZ = hash(vec2(number, 5.0)) - 0.5;
  vec3 travels = normalize(vec3(travelX, -0.25, travelZ));
  vec3 head = normalize(startsAt + travels * age * 0.35);
  vec3 fromHead = direction - head;
  float behindHead = dot(fromHead, -travels);
  float offTrail = length(cross(fromHead, travels));
  float trailWidth = smoothstep(0.0045, 0.0, offTrail);
  float trailLength = smoothstep(0.13, 0.0, behindHead);
  float trail = trailWidth * trailLength * step(0.0, behindHead) * step(age, 1.0);
  return trail * uNight * SHOOTING_STAR_COLOUR * 1.6;
}

vec3 moonsGlow(float fromMoon) {
  return uNight * MOON_GLOW_COLOUR * exp(-fromMoon * 8.0);
}

// A full moon lights the air of the whole sky a little, most towards itself: a moonlit sky is a deep blue, not black.
vec3 moonlitAir(float fromMoon, float moonUp) {
  return uNight * moonUp * MOONLIT_AIR * (0.45 + 0.55 * exp(-fromMoon * 1.1));
}

// The disc is as wide as the sun's, as the real one is; it is paler towards the middle than at the limb, with the seas
// of the real moon's face (moon-face-picture.ts). Its north points to the sky's pole, as the real one's does: it rises
// tipped over and stands upright in the south.
vec3 moonsFace(vec3 direction) {
  // (the moon never stands near the pole, so its north is never too short to normalise)
  vec3 northOnMoon = normalize(SKY_POLE - uMoonDirection * dot(SKY_POLE, uMoonDirection));
  vec3 rightOnMoon = cross(uMoonDirection, northOnMoon);
  vec2 onDisc = vec2(dot(direction, rightOnMoon), dot(direction, northOnMoon)) / MOON_RADIUS;
  float ground = texture2D(uMoonFace, 0.5 + 0.5 * onDisc).r;
  float towardsLimb = dot(onDisc, onDisc);
  return MOON_COLOUR * ground * (1.0 - MOON_LIMB_DARKER * towardsLimb);
}

// How much of the disc shows so far from its middle. (It shows before the night has quite come: a full moon is up in the
// dusk.)
float moonsDisc(float fromMoon) {
  float byNight = smoothstep(0.0, MOON_SHOWS_BY_NIGHT, uNight);
  return byNight * smoothstep(MOON_RADIUS, MOON_RADIUS - MOON_EDGE, fromMoon);
}
