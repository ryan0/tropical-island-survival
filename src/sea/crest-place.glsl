// Where the groundswell's crest lies now, in a direction from the atoll's centre: the crest nearest the line its waves
// break on. The breaker's own mesh keeps to it (breaker.vert.glsl), and the sea's mesh leaves out the strip that the
// breaker's draws (water.vert.glsl), so both must find the same crest: this is the one place that finds it.
//
// Its waves break twice, on the reef and, what is left of them, on the sand, and there is such a line, and a strip, for
// each. `onShore` says which is asked for: 0 the reef's, 1 the shore's.
//
// Needs the wave model (waves.glsl) and uTime; MAIN_SWELL_TOWARDS, MAIN_SWELL_PERIOD, MAIN_SWELL_VARIETY; and
// BREAK_LINES_ALONG, CREST_SECONDS_BEFORE, CREST_SECONDS_AFTER, each (the reef's, the shore's), and CREST_BANDS
// (sea-defines.ts).

#include "held-crest"

uniform sampler2D uCrests;    // where the main swell's crest lies (crest-picture.ts)

// The strip round the crest that is the breaker's own mesh's to draw: so many metres ahead of the crest, towards the
// shore, and so many behind it. Within it the sea's mesh leaves the sea out.
const vec2 STRIPS_AHEAD = vec2(9.0, 4.5);
const vec2 STRIPS_BEHIND = vec2(11.0, 4.5);
// The shore's strip is never further off the beach than this, nor the reef's nearer.
const float SHORE_STRIP_WITHIN = 30.0;
// A wave on the shore is so much smaller than one on the reef: what is laid out in metres along it lies closer by this.
const float SHORE_WAVE_SMALLER = 2.4;
float ofBreak(vec2 ofReefAndShore, float onShore) {
  return mix(ofReefAndShore.x, ofReefAndShore.y, onShore);
}
// Half the swell's period either side of the line the waves break on, the crest that is followed changes from one wave
// to the next. How well it is held there, 0 to 1: it is let go over the last of that time, this share of it.
const float CREST_LET_GO_OVER = 0.45;
// Up to where the sea leaves the strip to the breaker's mesh (a little sooner than that one ends, at HELD_TO_BE_DRAWN:
// between the two both are drawn, and lie on each other); and between which the wave that is let go comes down from the breaker's shape
// to the sea's own. (It must be all the way down before it is let go. Let go while it still tumbled, a whole wave of
// white water turned into smooth sea within an eighth of a second, once for every wave.)
const float HELD_TO_BE_LEFT_OUT = 0.31;
const vec2 HELD_TO_STAND = vec2(0.34, 0.95);

// The picture is come into over its first so many seconds, and left over its last.
const float CREST_LEFT_OVER = 1.5;

// The swell's crests gone by on the line its waves break on, whole and part, in this direction.
float turnsOnBreakLine(vec2 outwards, float lineFromCentre) {
  vec2 onLine = outwards * lineFromCentre;
  float arrivalAtLine = dot(onLine, MAIN_SWELL_TOWARDS) / OPEN_SEA_SPEED
    + texture2D(uSeaFloor, onLine / SEA_PICTURE_SPAN + 0.5).x;
  return (uTime - arrivalAtLine) / MAIN_SWELL_PERIOD + 0.5;
}

float breakLineFromCentre(float th, float onShore) {
  return islandR(th) + offshoreOfReef(ofBreak(BREAK_LINES_ALONG, onShore), th);
}

// The crest nearest that line (`wavesAgo` 0), or the one of the wave before it, which runs in as white water (1):
// (how far from the atoll's centre it lies, in metres; the way the wave travels there, of unit length (x, z); whether
// there is a crest there to be found, 0 to 1).
vec4 crestOfWave(vec2 outwards, float th, float wavesAgo, float onShore) {
  float lineFromCentre = breakLineFromCentre(th, onShore);
  float turns = turnsOnBreakLine(outwards, lineFromCentre);
  float sinceCrossing = secondsSinceCrest(turns - wavesAgo, MAIN_SWELL_PERIOD, th, MAIN_SWELL_VARIETY)
    + wavesAgo * MAIN_SWELL_PERIOD;
  float before = ofBreak(CREST_SECONDS_BEFORE, onShore);
  float after = ofBreak(CREST_SECONDS_AFTER, onShore);
  float moment = clamp((sinceCrossing + before) / (before + after), 0.0, 1.0);
  // (the two lie one below the other in the picture)
  float inPicture = mix(ofBreak(CREST_BANDS.xz, onShore), ofBreak(CREST_BANDS.yw, onShore), moment);
  vec4 crest = texture2D(uCrests, vec2(th / FULL_TURN + 0.5, inPicture));
  // (how well the shore's can be followed is in the picture itself)
  float followed = mix(texture2D(uSeaFloor, outwards * lineFromCentre / SEA_PICTURE_SPAN + 0.5).w, 1.0, onShore);
  float isThere = crest.w * followed * smoothstep(-before, CREST_LEFT_OVER - before, sinceCrossing)
    * (1.0 - smoothstep(after - CREST_LEFT_OVER, after, sinceCrossing));
  return vec4(lineFromCentre + crest.x, crest.yz / max(length(crest.yz), 1e-4), isThere);
}

// How much the water before that wave has to do with it, 0 to 1: it mirrors the wave's dark face and lies in its white's
// shade (water-colour/functions/wave-in-the-mirror.glsl, water-colour/shade-before-white-water.glsl). Only a wave that
// stands up for the depth it is in has either: before a long low swell over deep water, the likeness of a face it has not
// was a dark crease along its crest. `height` is the wave's, `at` where the water is.
const vec2 STANDS_FOR_ITS_DEPTH = vec2(0.14, 0.34);
float toldOfWave(float held, float height, vec2 at) {
  float depth = texture2D(uSeaFloor, at / SEA_PICTURE_SPAN + 0.5).z;
  return held * smoothstep(STANDS_FOR_ITS_DEPTH.x, STANDS_FOR_ITS_DEPTH.y, height / max(depth, 0.1));
}

// Which wave that crest is, counted from one to the next: the same number for as long as the crest is followed.
float numberOfWave(vec2 outwards, float th, float onShore) {
  return floor(turnsOnBreakLine(outwards, breakLineFromCentre(th, onShore)));
}

// (how well it is held, marked with which wave it is of: held-crest.glsl)
float markedByWave(float held, vec2 outwards, float th, float onShore) {
  return held + EVERY_SECOND_WAVE * mod(numberOfWave(outwards, th, onShore), 2.0);
}

// A place's way along the crest, in metres of a wave the size of the reef's: all that makes one stretch of a breaking wave
// differ from the next is laid out by this, for each wave at a place of its own. It is measured on the line the waves break
// on, which stands still. (Measured on the crest, by the direction and how far that is from the atoll's centre, a place's own
// number ran on as the wave came in: at home, a quarter of the way round, one and a half times as fast. So every patch of
// white, tower and lobe ran along the wave at 10 m/s, and on the shore foam flashed on and off.)
const float WAVES_LIE_APART = 137.3;
const float WAVES_TOLD_APART = 32.0;
float alongTheCrest(vec2 outwards, float th, float wavesAgo, float onShore) {
  float number = numberOfWave(outwards, th, onShore) - wavesAgo;
  return th * breakLineFromCentre(th, onShore) * mix(1.0, SHORE_WAVE_SMALLER, onShore)
    + WAVES_LIE_APART * mod(number, WAVES_TOLD_APART);
}

// The crest the breaker's mesh keeps to: the same of the crest nearest the line, but at last how well it is held to,
// 0 to 1.
vec4 crestPlaceAt(vec2 outwards, float th, float onShore) {
  float beforeItChanges = 1.0 - abs(fract(turnsOnBreakLine(outwards, breakLineFromCentre(th, onShore))) - 0.5) * 2.0;
  return crestOfWave(outwards, th, 0.0, onShore) * vec4(1.0, 1.0, 1.0, min(beforeItChanges / CREST_LET_GO_OVER, 1.0));
}
