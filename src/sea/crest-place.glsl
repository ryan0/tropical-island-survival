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
// The mesh takes over from the sea and gives back to it at this share of half the swell's period either side of the
// line the waves break on: there the crest it follows changes from one wave to the next.
const vec2 CREST_LET_GO = vec2(0.86, 0.94);

// (How far from the atoll's centre the crest lies, in metres; the way the wave travels there, of unit length (x, z);
// whether there is a crest to follow, 1 or 0, fading between.)
vec4 crestPlaceAt(vec2 outwards, float th) {
  float lineFromCentre = islandR(th) + offshoreOfReef(BREAK_LINE_ALONG, th);
  vec2 onLine = outwards * lineFromCentre;
  float arrivalAtLine = dot(onLine, MAIN_SWELL_TOWARDS) / OPEN_SEA_SPEED
    + texture2D(uSeaFloor, onLine / SEA_PICTURE_SPAN + 0.5).x;
  float turns = (uTime - arrivalAtLine) / MAIN_SWELL_PERIOD + 0.5;
  float sinceCrossing = secondsSinceCrest(turns, MAIN_SWELL_PERIOD, th, MAIN_SWELL_VARIETY);
  float momentInPicture = (sinceCrossing + CREST_SECONDS_BEFORE) / (CREST_SECONDS_BEFORE + CREST_SECONDS_AFTER);
  vec4 crest = texture2D(uCrests, vec2(th / FULL_TURN + 0.5, momentInPicture));
  float followed = crest.w * inBreakerArc(th) * (1.0 - smoothstep(CREST_LET_GO.x, CREST_LET_GO.y, abs(fract(turns) - 0.5) * 2.0));
  return vec4(lineFromCentre + crest.x, crest.yz / max(length(crest.yz), 1e-4), followed);
}
