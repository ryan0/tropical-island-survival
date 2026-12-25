// How heavy a wave breaks here, the wind's say in it included, and how far its breaking has gone at this place on its crest.
//
// Needs waves.glsl and noise (shaders/shared/noise); uTime, uWind and uDebugMode, declared by the includer; WIND_BLOWS (the
// way it blows, of unit length) and SHAPE_ROLLER_DOWN_BY and SHAPE_BURST_FORMED_BY (sea-defines.ts).

// The wind has a say in how heavy a wave breaks: one that blows with the wave pushes its crest over before it is ripe, and
// it spills; one against it holds it up, and it goes over later and hollower. By so much each, for the strongest wind
// along the wave's own way.
const vec2 WIND_SHAPES = vec2(0.30, 0.12);

// How strongly the wind blows along with a wave that travels this way (`heading`, of unit length): 1 a high wind from
// straight behind it, -1 one in its face.
float windWith(vec2 heading) {
  return uWind * dot(WIND_BLOWS, heading);
}

// How heavy a wave breaks here, 0 to 1, wind and all: `byTheFloor` is what breakingAt gives (timing.glsl).
float heavinessHere(float byTheFloor, vec2 heading) {
  float wind = windWith(heading) * step(-0.5, uDebugMode);
  return clamp(byTheFloor - WIND_SHAPES.x * max(wind, 0.0) + WIND_SHAPES.y * max(-wind, 0.0), 0.0, 1.0);
}

// The lip is not thrown all along at once: here a stretch of it is a little ahead and there one hangs back, and its edge
// comes down as a ragged fringe. By up to half this much of its fall, in stretches this many metres long. (Not in shorter
// ones: the mesh's columns draw those as stairs.)
const float LIP_UNEVEN = 0.26;
const float LIP_UNEVEN_ACROSS = 3.4;
// And a soft wave does not go white all along at once: it lets go in places, metres apart, and between them the face is
// clear for a while yet, so that it comes down in tongues of every length. By up to half so many stages, in patches so many
// metres long, the broad ones, the short and the shortest, each with its share. (In shorter ones than these the mesh's
// columns, 0.4 m apart, drew the tip of a tongue as a tooth.)
const float ROLLER_UNEVEN = 3.6;
// (a small lip holds together better: so much of that)
const float LIP_ROLLER_UNEVEN = 0.60;
const vec3 ROLLER_UNEVEN_ACROSS = vec3(5.0, 2.6, 1.5);
const vec3 ROLLER_UNEVEN_SHARES = vec3(0.56, 0.30, 0.14);
// The short patches and the shortest change so fast, in patches a second: slower than the wave's own breaking goes on, or a
// place that has gone white goes clear again.
const vec2 ROLLER_UNEVEN_CHANGES = vec2(0.2, 0.28);
// It comes and goes over these stages: in fewer, the white of a place ahead of its time would draw back up the face.
const vec2 ROLLER_UNEVEN_COMES = vec2(-2.4, 0.4);
const vec2 ROLLER_UNEVEN_GOES = vec2(1.4, 4.4);
// It takes its time over it, too: its white goes down at so much of the pace of a lip that falls clear. But a small lip
// has not far to fall: it is down in so many stages, where a lip that falls clear takes one.
const float ROLLER_PACE = 0.72;
const float SMALL_LIP_LANDS = 0.70;
// The stage of the wave's breaking, as its lip has it here.
float stageOfLip(float crestStage, float alongCrest, float heaviness) {
  float lipInTheAir = smoothstep(0.0, 0.35, crestStage) * (1.0 - smoothstep(0.8, 1.0, crestStage));
  float rolling = smoothstep(ROLLER_UNEVEN_COMES.x, ROLLER_UNEVEN_COMES.y, crestStage)
    * (1.0 - smoothstep(ROLLER_UNEVEN_GOES.x, ROLLER_UNEVEN_GOES.y, crestStage));
  float fallsFar = smoothstep(0.25, 0.5, heaviness);
  float rollerPace = mix(ROLLER_PACE, 1.0, fallsFar);
  float lipLands = mix(mix(1.0 / ROLLER_PACE, SMALL_LIP_LANDS, throwsLip(heaviness)), 1.0, fallsFar);
  float ownStage = min(crestStage, 0.0) + clamp(crestStage / lipLands, 0.0, 1.0)
    + max(crestStage - lipLands, 0.0) * rollerPace;
  float letsGo = ROLLER_UNEVEN_SHARES.x * noise(vec2(alongCrest / ROLLER_UNEVEN_ACROSS.x, 8.3))
    + ROLLER_UNEVEN_SHARES.y * noise(vec2(alongCrest / ROLLER_UNEVEN_ACROSS.y, ROLLER_UNEVEN_CHANGES.x * uTime))
    + ROLLER_UNEVEN_SHARES.z * noise(vec2(alongCrest / ROLLER_UNEVEN_ACROSS.z, ROLLER_UNEVEN_CHANGES.y * uTime + 5.7)) - 0.5;
  return ownStage + LIP_UNEVEN * lipInTheAir * (noise(vec2(alongCrest / LIP_UNEVEN_ACROSS, 3.1)) - 0.5)
    + ROLLER_UNEVEN * mix(1.0, LIP_ROLLER_UNEVEN, throwsLip(heaviness)) * rolling * (1.0 - fallsFar) * letsGo;
}

// How far the wave's front has become one white mass, 0 to 1: where a lip falls clear, as soon as it has landed and burst;
// where the white rolls down the face, when it has come right down.
const float ROLLER_LANDS_OVER = 0.45;
float landedAt(float crestStage, float heaviness) {
  float clear = fallsClear(heaviness);
  return smoothstep(mix(SHAPE_ROLLER_DOWN_BY - ROLLER_LANDS_OVER, 1.0, clear),
    mix(SHAPE_ROLLER_DOWN_BY, SHAPE_BURST_FORMED_BY, clear), crestStage);
}
