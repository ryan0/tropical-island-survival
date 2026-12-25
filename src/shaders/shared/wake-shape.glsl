// The wake of someone wading or swimming (sea/wake.ts says where and when each of his steps cut the water).
//
// What it is built on is docs/research/a-waders-wake.md, with photographs listed in
// docs/reference-photos/wading-wake.md. Nothing leads a moving wader: the waves that keep pace with him carry
// their energy at half his speed or less, so all of it falls behind. Behind him is a V and not rings: two arms
// of a few thin, nearly straight crests, each crest square to a line 35 degrees off his heading, the arms
// themselves lying 19 degrees off his track. The crests keep pace with him (a wake stands still to the one who
// makes it), but the water that carries them does not: each step leaves a packet of them to either side, which
// drifts out along that 35 degree line at four tenths of his speed, spreading and flattening as it goes, and the
// packets of his last few steps, lying one behind another, are the arm. Between the two arms the water is
// crinkled with ripples a finger or two long. And it is weak: a slope of 0.02 to 0.07 half a metre off, less
// than the wind's own ripples; on the floor its crests brighten and darken the sun's light by a tenth to three
// tenths, under a net of light many times as strong. Looking down, a wader hardly sees it; looking back along the
// water he sees the arms as a few thin lines of sky, and when he stops they run on past him and are gone.
// (One liberty: the crests are a hand or two apart, as a man's are at a walk, whatever pace the player goes at.
// At the player's own four metres a second they would be a launch's, metres apart.)
// (At first it was six perfect rings of evenly spaced ripples spreading from where he had been, with more pushed
// before him: "far too regular", and they stuck out. Ryan, 27 November 2026. Then, on the research, a packet to
// each side at every step, each with crests of its own: too small to hold more than one crest apiece, and no
// two agreeing, they could not be seen at all.)
//
// One shape, used three ways: the sea's surface takes its slope and its crinkle (sea/water-colour/wind-on-water.glsl), and the
// ground, the rocks and the coral take the light it throws on them (terrain-colour.glsl, seatint.glsl).
//
// Needs the define WAKE_STEPS (how many steps are kept) and the uniforms uWakeSteps[WAKE_STEPS] (each step's
// place, x and z, the moment it was made by uTime, and its strength), uWakeWays[WAKE_STEPS] (the way he was
// going, x and z, one long; his pace, m/s; and a number from 0 to 1 that makes each step unlike the last),
// uWader (where he is, x and z), uWakeShare (how strong it is all drawn: 1, but for a debug slider) and uTime.

// How steep a packet's crests are as it leaves, and how fast they flatten (halved after 1 / WAKE_FLATTENS
// seconds); a packet is gone WAKE_LASTS seconds after its step, fading from a third of that.
// (Twice what the research has, and a liberty: at its 0.07 the arms could be made out from straight above and
// not at all from the wader's own eye, which is as it is in the photographs taken from one. So little would
// tell him nothing of where the surface lies.)
const float WAKE_STEEP = 0.15;
const float WAKE_FLATTENS = 0.9;
const float WAKE_LASTS = 1.9;
// The crests are this far apart (m). A packet starts this far to its side of his track (m: half his width), is
// this far across (m: wide enough that one step's packet runs into the next's, and holds three crests), and
// grows this much wider each second.
const float WAKE_CRESTS_APART = 0.3;
const float WAKE_STARTS_ASIDE = 0.15;
const vec2 WAKE_PACKET_ACROSS = vec2(0.46, 0.14);
// The crinkled water between the arms: this far across at each step (m), and gone in this many seconds.
const float WAKE_CRINKLED_ACROSS = 0.34;
const float WAKE_CRINKLE_LASTS = 1.1;
// (Nothing of it is looked for further from the wader than this: its last packet has faded by then.)
const float WAKE_WITHIN = 11.0;
// A crest is a lens and a trough spreads the light: under water so many metres deep, a surface whose slope
// steepens by 1 in a metre brightens or darkens the sun's light by this share of it for each metre of depth (the
// quarter by which water bends light). The light is changed by no more than these shares, down and up; and deeper
// than the second of the depths below the lines have run together again, from the first on.
const float WAKE_GATHERS_LIGHT = 0.25;
const vec2 WAKE_LIGHT_AT_MOST = vec2(-0.3, 0.6);
const vec2 WAKE_LIGHT_GONE_BELOW = vec2(1.5, 4.0);

// Where a packet goes from the heading: the cosine and the sine of 35.26 degrees. Its crests keep pace with the
// wader, so they run along that line at his pace times the cosine; and the packet drifts along it at 0.408 of
// his pace, half as fast.
const vec2 WAKE_ARM_TURNED = vec2(0.8165, 0.5774);
const float WAKE_PACKET_DRIFTS = 0.408;
const float WAKE_FULL_TURN = 6.2832;

// One packet of crests: what it adds to the surface's slope (x, z) and to how fast that slope steepens along the
// crests' own way (third). fromStep: this place from where the step was made. arm: the way the packet goes, one
// long. aside: how far to the side it started. steep: how steep its crests are now. run: how far its crests have
// run since the step (m), and drifted: how far the packet has. across: how far across it is.
vec3 wakePacket(vec2 fromStep, vec2 arm, vec2 aside, float steep, float run, float drifted, float across) {
  vec2 fromMiddle = fromStep - arm * drifted - aside;
  float crests = WAKE_FULL_TURN / WAKE_CRESTS_APART;
  float along = crests * (dot(arm, fromStep - aside) - run);
  float here = steep * exp(-dot(fromMiddle, fromMiddle) / (across * across));
  return vec3(arm * (sin(along) * here), cos(along) * here * crests);
}

// What the wake does to the surface at a place (x, z): its slope (first two), how fast that slope steepens along
// the crests' way, in a metre (third: less than nought under a crest), and how crinkled the water is between the
// arms, 0 to 1 and a little over (fourth).
vec4 wakeAt(vec2 xz) {
  vec2 fromWader = xz - uWader.xy;
  vec4 wake = vec4(0.0);
  // (arithmetic only, with no picture read: it may sit in a branch)
  if (dot(fromWader, fromWader) < WAKE_WITHIN * WAKE_WITHIN) {
    for (int i = 0; i < WAKE_STEPS; i++) {
      vec4 made = uWakeSteps[i];
      vec4 way = uWakeWays[i];
      float age = max(uTime - made.z, 0.0);
      float left = made.w * (1.0 - smoothstep(0.33 * WAKE_LASTS, WAKE_LASTS, age));
      vec2 fromStep = xz - made.xy;
      vec2 toTheSide = vec2(-way.y, way.x);
      float steep = left * WAKE_STEEP / (1.0 + WAKE_FLATTENS * age);
      // (the crests keep pace with him, give or take a part of a crest from step to step, so that one step's
      // run into the next's and are now and then broken; and one foot's packets are not the other's)
      float run = way.z * WAKE_ARM_TURNED.x * age + 0.25 * WAKE_CRESTS_APART * (way.w - 0.5);
      float drifted = WAKE_PACKET_DRIFTS * way.z * age;
      float across = WAKE_PACKET_ACROSS.x + WAKE_PACKET_ACROSS.y * age;
      wake.xyz += wakePacket(fromStep, way.xy * WAKE_ARM_TURNED.x + toTheSide * WAKE_ARM_TURNED.y,
        toTheSide * WAKE_STARTS_ASIDE, steep * (0.55 + 0.45 * way.w), run, drifted, across);
      wake.xyz += wakePacket(fromStep, way.xy * WAKE_ARM_TURNED.x - toTheSide * WAKE_ARM_TURNED.y,
        -toTheSide * WAKE_STARTS_ASIDE, steep * (1.0 - 0.45 * way.w), run, drifted, across);
      wake.w += made.w * (1.0 - smoothstep(0.0, WAKE_CRINKLE_LASTS, age))
        * exp(-dot(fromStep, fromStep) / (WAKE_CRINKLED_ACROSS * WAKE_CRINKLED_ACROSS));
    }
  }
  return wake * uWakeShare;
}

// The light the wake adds to the sun's on a thing so many metres under it, as a share of that light: bright lines
// under its crests and dark between.
float wakeLightAt(vec2 xz, float depth) {
  float gathered = -WAKE_GATHERS_LIGHT * depth * wakeAt(xz).z;
  return clamp(gathered, WAKE_LIGHT_AT_MOST.x, WAKE_LIGHT_AT_MOST.y)
    * (1.0 - smoothstep(WAKE_LIGHT_GONE_BELOW.x, WAKE_LIGHT_GONE_BELOW.y, depth));
}
