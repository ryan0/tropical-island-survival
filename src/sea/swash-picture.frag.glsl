// The swash as it stands now, for each direction from the atoll's centre (swash-picture.ts): four rows of dots, from
// which the sand's shader draws the sheet of water on the beach and what it leaves (src/world/swash-on-sand.glsl).
//
// The first row is the shore's own picture, as it is: so the sand's shader, which may read no more pictures than it does,
// has both in one. The second is the sheet of the wave that is on the sand now, or was last: (how high its edge stands
// now, in metres above the still sea; how far on it is, 0 to 2, timing.glsl's sheetIsOn; its reach in metres; a number of
// its own, by which its edge is shaped). The third is the sheet before: (its reach; the seconds since it was there; its
// number; and how high the beach is wet from the largest waves of late, in metres). The fourth is as the second, for the
// sheet that comes up the sand over the one seen, or lies below still water where there is none.
//
// Needs the wave model's defines (see waves.glsl) and SWASH_DIRECTIONS, the picture's dots across.

uniform sampler2D uShoreRound;    // the shore in each direction from the centre (shore-round-picture.ts)
uniform float uTime;    // seconds on the clock the waves run by
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)

#include "waves"

// The largest waves of a set run this much higher than the swell's size says, and up to there the beach stays wet.
const float WET_ABOVE_REACH = 1.0;
// A sheet's trace sinks into the sand by so much a second (metres of height), by which the higher of two is told.
const float TRACE_SINKS = 0.03;

struct Sheet {
  float edge;
  float on;
  float reach;
  float number;
  float since;
};

Sheet sheetOfWave(float fullReach, float th, float turnsAtWaterline, float wavesGoneBy, float period, float variety) {
  float reach = reachOfSheet(fullReach, th, wavesGoneBy, variety);
  float since = sinceAtWaterline(turnsAtWaterline, wavesGoneBy, period, th, variety);
  float on = sheetIsOn(since, reach);
  // (the groundswell's waves and the windswell's never have one number)
  return Sheet(sheetEdge(reach, on), on, reach, mod(wavesGoneBy, 23.0) + 0.1 * variety, since);
}

// Which of two sheets is the one to be seen: the higher, but a new one from when it is within a finger of the one going
// back. (By their heights alone, two that lay as high as each other took turns from dot to dot along the beach.)
const float LATER_COUNTS_HIGHER = 0.003;
float standing(Sheet sheet) {
  return sheet.edge - LATER_COUNTS_HIGHER * min(sheet.since, 60.0) - step(sheet.since, 0.0);
}
float traceOf(Sheet sheet) {
  return sheet.reach - TRACE_SINKS * sheet.since - step(sheet.since, 0.0);
}

Sheet seen = Sheet(-SETS_OUT_BELOW, 2.0, 0.0, 0.0, 1e3);
Sheet before = Sheet(-SETS_OUT_BELOW, 2.0, 0.0, 0.0, 1e3);
Sheet next = Sheet(-SETS_OUT_BELOW, 2.0, 0.0, 0.0, 1e3);
void counts(Sheet sheet) {
  Sheet lost = sheet;
  if (standing(sheet) > standing(seen)) {
    lost = seen;
    seen = sheet;
  }
  if (traceOf(lost) > traceOf(before)) before = lost;
  if (lost.on < seen.on && lost.edge > next.edge) next = lost;
}

// (waves.glsl's SWELLS is one of these for each swell: here each gives its last two waves' sheets)
#undef SWELL
#define SWELL(NAME, DELAY, TOWARDS, PERIOD, SIZE, VARIETY, CAN_PLUNGE, RUN_UP) fullReach = RUN_UP * SIZE * uSwellStrengths.DELAY * strength * alongShoreSwing(th, uTime, VARIETY); turns = (uTime - dot(waterline.xy, TOWARDS) / OPEN_SEA_SPEED - delays.DELAY) / PERIOD; counts(sheetOfWave(fullReach, th, turns, lastAtWaterline(turns, PERIOD), PERIOD, VARIETY)); counts(sheetOfWave(fullReach, th, turns, lastAtWaterline(turns, PERIOD) - 1.0, PERIOD, VARIETY)); wetTo = max(wetTo, WET_ABOVE_REACH * fullReach);

void main() {
  float roundTheShore = gl_FragCoord.x / SWASH_DIRECTIONS;
  gl_FragColor = texture2D(uShoreRound, vec2(roundTheShore, 0.5));
  if (gl_FragCoord.y < 1.0) return;

  float th = (roundTheShore - 0.5) * FULL_TURN;
  vec4 waterline = waterlineAt(th);
  vec2 delays = waterline.zw;
  float strength = swellReaching(th, 0.0);
  float wetTo = 0.0;
  float fullReach;
  float turns;
  SWELLS

  gl_FragColor = vec4(seen.edge, seen.on, seen.reach, seen.number);
  if (gl_FragCoord.y > 2.0) gl_FragColor = vec4(before.reach, min(before.since, 100.0), before.number, wetTo);
  if (gl_FragCoord.y > 3.0) gl_FragColor = vec4(next.edge, next.on, next.reach, next.number);
}
