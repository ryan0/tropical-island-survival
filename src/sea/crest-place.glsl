// Where the groundswell's crest lies now, in a direction from the atoll's centre: the crest nearest the line its waves
// break on. The breaker's own mesh keeps to it (breaker.vert.glsl), and the sea's mesh leaves out the strip that the
// breaker's draws (water.vert.glsl), so both must find the same crest: this is the one place that finds it.
//
// Needs the wave model (waves.glsl) and uTime; MAIN_SWELL_TOWARDS, MAIN_SWELL_PERIOD, MAIN_SWELL_VARIETY,
// BREAK_LINE_ALONG, CREST_SECONDS_BEFORE and CREST_SECONDS_AFTER (water-materials.ts).

uniform sampler2D uCrests;    // where the main swell's crest lies (crest-picture.ts)

// The strip round the crest that is the breaker's own mesh's to draw: so many metres ahead of the crest, towards the
// shore, and so many behind it. Within it the sea's mesh leaves the sea out.
const float STRIP_AHEAD = 9.0;
const float STRIP_BEHIND = 11.0;
// Half the swell's period either side of the line the waves break on, the crest that is followed changes from one wave
// to the next. How well it is held there, 0 to 1: it is let go over the last of that time, this share of it.
const float CREST_LET_GO_OVER = 0.45;
// Up to where the breaker's mesh is drawn, and where the sea leaves the strip to it (a little sooner: between the two
// both are drawn, and lie on each other); and between which the wave that is let go comes down from the breaker's shape
// to the sea's own. (It must be all the way down before it is let go. Let go while it still tumbled, a whole wave of
// white water turned into smooth sea within an eighth of a second, once for every wave.)
const float HELD_TO_BE_DRAWN = 0.13;
const float HELD_TO_BE_LEFT_OUT = 0.31;
const vec2 HELD_TO_STAND = vec2(0.34, 0.95);

// The picture is left over its last so many seconds.
const float CREST_LEFT_OVER = 1.5;

// The swell's crests gone by on the line its waves break on, whole and part, in this direction.
float turnsOnBreakLine(vec2 outwards, float lineFromCentre) {
  vec2 onLine = outwards * lineFromCentre;
  float arrivalAtLine = dot(onLine, MAIN_SWELL_TOWARDS) / OPEN_SEA_SPEED
    + texture2D(uSeaFloor, onLine / SEA_PICTURE_SPAN + 0.5).x;
  return (uTime - arrivalAtLine) / MAIN_SWELL_PERIOD + 0.5;
}

float breakLineFromCentre(float th) {
  return islandR(th) + offshoreOfReef(BREAK_LINE_ALONG, th);
}

// The crest nearest that line (`wavesAgo` 0), or the one of the wave before it, which runs in as white water (1):
// (how far from the atoll's centre it lies, in metres; the way the wave travels there, of unit length (x, z); whether
// there is a crest there to be found, 0 to 1).
vec4 crestOfWave(vec2 outwards, float th, float wavesAgo) {
  float lineFromCentre = breakLineFromCentre(th);
  float turns = turnsOnBreakLine(outwards, lineFromCentre);
  float sinceCrossing = secondsSinceCrest(turns - wavesAgo, MAIN_SWELL_PERIOD, th, MAIN_SWELL_VARIETY)
    + wavesAgo * MAIN_SWELL_PERIOD;
  float momentInPicture = (sinceCrossing + CREST_SECONDS_BEFORE) / (CREST_SECONDS_BEFORE + CREST_SECONDS_AFTER);
  vec4 crest = texture2D(uCrests, vec2(th / FULL_TURN + 0.5, momentInPicture));
  float followed = texture2D(uSeaFloor, outwards * lineFromCentre / SEA_PICTURE_SPAN + 0.5).w;
  float isThere = crest.w * followed
    * (1.0 - smoothstep(CREST_SECONDS_AFTER - CREST_LEFT_OVER, CREST_SECONDS_AFTER, sinceCrossing));
  return vec4(lineFromCentre + crest.x, crest.yz / max(length(crest.yz), 1e-4), isThere);
}

// The crest the breaker's mesh keeps to: the same of the crest nearest the line, but at last how well it is held to,
// 0 to 1.
vec4 crestPlaceAt(vec2 outwards, float th) {
  float beforeItChanges = 1.0 - abs(fract(turnsOnBreakLine(outwards, breakLineFromCentre(th))) - 0.5) * 2.0;
  return crestOfWave(outwards, th, 0.0) * vec4(1.0, 1.0, 1.0, min(beforeItChanges / CREST_LET_GO_OVER, 1.0));
}
