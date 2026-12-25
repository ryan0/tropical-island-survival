// The swash as it stands now, for each direction from the atoll's centre (swash-picture.ts): four rows of dots, from
// which the sand's shader draws the sheet of water on the beach and what it leaves (src/world/swash-on-sand.glsl).
//
// The first row is the shore's own picture as it is, but for its last number, which is how high the sea's edge stands now
// where no sheet covers it (metres above the still sea): so the sand's shader, which may read no more pictures than it does,
// has both in one. The second is the sheet of the wave that is on the sand now, or was last: (how high its edge stands
// now, in metres above the still sea; how far on it is, 0 to 2, timing.glsl's sheetIsOn; its reach in metres; a number of
// its own, by which its edge is shaped). The third is the sheet before: (its reach; the seconds since it was there; its
// number; and how high the beach is wet from the largest waves of late, in metres). The fourth is as the second, for the
// sheet that comes up the sand over the one seen, or lies below still water where there is none.
//
// Needs the wave model's defines (see waves.glsl), SWASH_DIRECTIONS, the picture's dots across, and TRACE_SINKS
// (swash-picture.ts).

uniform sampler2D uShoreRound;    // the shore in each direction from the centre (shore-round-picture.ts)
uniform float uTime;    // seconds on the clock the waves run by
uniform float uDebugMode;     // switches parts of the water off (docs/DEVICE_NOTES.md)

#include "waves"

// The largest waves of a set run this much higher than the swell's size says, and up to there the beach stays wet.
const float WET_ABOVE_REACH = 1.0;

// The wind's own small waves come ashore between the swells': every few seconds one runs a stride up the sand. So often
// (seconds), and with such a reach (metres), in the lightest air and more by how big the windswell is. They come in at a
// slant, now from the one side and now from the other, so that each runs along the beach as it runs up it.
// (Without them the water between two waves of the swell was seen to stand still.)
const float LAPS_PERIOD = 3.3;
const float LAPS_VARIETY = 4.3;
const vec2 LAPS_REACH = vec2(0.065, 0.045);
float lapsSlant(float th) {
  return 2.5 * sin(5.0 * th) + 1.6 * sin(9.0 * th + 1.0) + 0.5 * sin(31.0 * th + 2.0);
}
// And under those the edge itself is never level nor at rest: it rises quicker than it falls, by so much (metres), so often.
const float RIPPLES_PERIOD = 2.1;
const float RIPPLES_LIFT = 0.022;
float edgeRippled(float th) {
  float turns = uTime / RIPPLES_PERIOD - 1.7 * lapsSlant(th + 0.7) - 1.3 * sin(23.0 * th);
  float onItsWay = fract(turns);
  return smoothstep(0.0, 0.35, onItsWay) * (1.0 - smoothstep(0.35, 1.0, onItsWay)) - 0.4;
}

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
// (Only one that has been as high as it goes has left any: told by when it set out, a wave still on its way up had its thread
// of foam and its shine lying where it would stop, in a box of wet sand that ran along the beach ahead of it.)
float sinceHighest(Sheet sheet) {
  return sheet.since - sheetRisesFor(sheet.reach);
}
float traceOf(Sheet sheet) {
  return sheet.reach - TRACE_SINKS * sinceHighest(sheet) - step(sheet.on, 1.0);
}

Sheet seen = Sheet(-SETS_OUT_BELOW, 2.0, 0.0, 0.0, 1e3);
float seenLeaves = 1.0;
Sheet before = Sheet(-SETS_OUT_BELOW, 2.0, 0.0, 0.0, 1e3);
Sheet next = Sheet(-SETS_OUT_BELOW, 2.0, 0.0, 0.0, 1e3);
// (leavesTrace: 1, or 0 for one of the wind's small waves. There is room for the one trace before, and a small wave's put out a
// large one's: the sand that had wetted was dry at once.)
void counts(Sheet sheet, float leavesTrace) {
  Sheet lost = sheet;
  float lostLeaves = leavesTrace;
  if (standing(sheet) > standing(seen)) {
    lost = seen;
    lostLeaves = seenLeaves;
    seen = sheet;
    seenLeaves = leavesTrace;
  }
  if (lostLeaves > 0.5 && traceOf(lost) > traceOf(before)) before = lost;
  if (lost.on < seen.on && lost.edge > next.edge) next = lost;
}

// (waves.glsl's SWELLS is one of these for each swell: here each gives its last two waves' sheets)
#undef SWELL
#define SWELL(NAME, DELAY, TOWARDS, PERIOD, SIZE, VARIETY, CAN_PLUNGE, RUN_UP) fullReach = RUN_UP * SIZE * uSwellStrengths.DELAY * strength * swellComesRound(th, TOWARDS) * alongShoreSwing(th, uTime, VARIETY); turns = (uTime - dot(waterline.xy, TOWARDS) / OPEN_SEA_SPEED - delays.DELAY) / PERIOD; counts(sheetOfWave(fullReach, th, turns, lastAtWaterline(turns, PERIOD), PERIOD, VARIETY), 1.0); counts(sheetOfWave(fullReach, th, turns, lastAtWaterline(turns, PERIOD) - 1.0, PERIOD, VARIETY), 1.0); wetTo = max(wetTo, WET_ABOVE_REACH * fullReach); edge += edgeBetweenSheets(fullReach, turns, PERIOD, VARIETY);

void main() {
  float roundTheShore = gl_FragCoord.x / SWASH_DIRECTIONS;
  float th = (roundTheShore - 0.5) * FULL_TURN;
  vec4 waterline = waterlineAt(th);
  vec2 delays = waterline.zw;
  float strength = swellReaching(th, 0.0);
  float wetTo = 0.0;
  float edge = 0.0;
  float fullReach;
  float turns;
  SWELLS
  float windswell = min(uSwellStrengths.y, 2.5);
  float laps = (LAPS_REACH.x + LAPS_REACH.y * windswell) * strength;
  turns = uTime / LAPS_PERIOD - lapsSlant(th);
  counts(sheetOfWave(laps, th, turns, lastAtWaterline(turns, LAPS_PERIOD), LAPS_PERIOD, LAPS_VARIETY), 0.0);
  counts(sheetOfWave(laps, th, turns, lastAtWaterline(turns, LAPS_PERIOD) - 1.0, LAPS_PERIOD, LAPS_VARIETY), 0.0);
  edge += RIPPLES_LIFT * (0.6 + 0.4 * windswell) * strength * edgeRippled(th);

  if (gl_FragCoord.y < 1.0) {
    gl_FragColor = vec4(texture2D(uShoreRound, vec2(roundTheShore, 0.5)).rgb, edge);
    return;
  }
  gl_FragColor = vec4(seen.edge, seen.on, seen.reach, seen.number);
  if (gl_FragCoord.y > 2.0) gl_FragColor = vec4(before.reach, min(sinceHighest(before), 100.0), before.number, wetTo);
  if (gl_FragCoord.y > 3.0) gl_FragColor = vec4(next.edge, next.on, next.reach, next.number);
}
