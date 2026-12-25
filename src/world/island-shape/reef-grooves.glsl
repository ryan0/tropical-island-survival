// The grooves between the fore reef's spurs. They have flat floors and steep walls; they run on into a high ridge as its
// surge channels, and the deepest run on across the terrace as chutes of sand and notch the drop-off's lip. (A groove's
// floor is about 4 m wide and its walls 2 m: the wide end of what real ones are, so that the ground's squares can draw
// them.)
#include "reef-zones"

// There are SPURS_ROUND spurs to the full turn (a whole number, or the ground has a seam due west) where they are an average
// distance apart, and they crowd together round the south, up to 1 + SPURS_CROWD_SOUTH times as close.
const float SPURS_ROUND = 88.0;
const float SPURS_CROWD_SOUTH = 0.9;
// How deep a chute is, as a share of the groove it runs on from.
const float CHUTE_SHARE = 0.3;

// The fore reef's grooves, the surge channels they run on into and the chutes they run out as: 1 on the flat
// floor of a deep groove, 0 on a spur or a buttress. No two are the same distance apart, some are deep and some
// faint, and each runs its own distance into the ridge. `along` is the distance along the reef, `highRidge` how
// much of a high ridge the crest is here (only a high ridge is cut by channels), `exposure` the sea's, and
// `spursEnd` where the spurs end here. (Every number that multiplies the direction is whole, or the ground would
// have a seam due west.)
float foreReefGroove(
  float direction, float distanceFromCentre, float along, float highRidge, float exposure, float spurWave,
  float spursEnd
) {
  // (the spurs wander less where they are fewer, or they would run into one another)
  float crowding = (1.0 + SPURS_CROWD_SOUTH * sin(direction)) / (1.0 + SPURS_CROWD_SOUTH);
  float across = SPURS_ROUND * (direction - SPURS_CROWD_SOUTH * cos(direction))
    + crowding * (1.8 * sin(direction * 23.0 + 0.7) + 1.2 * sin(direction * 57.0 + distanceFromCentre * 0.021)
    + 0.9 * sin(distanceFromCentre * 0.05 + direction * 11.0));
  // A groove has a floor and two walls. It begins as a slot and opens out over its first 20 m, so that a surge
  // channel in the ridge is narrow and the groove it becomes is wide.
  float begins = FORE_REEF_BEGINS + 2.0 - highRidge * (16.0 + 8.0 * sin(direction * 17.0 + 0.4));
  float opening = smoothstep(begins, begins + 20.0, along);
  float bed = smoothstep(mix(0.8, 0.33, opening), mix(0.98, 0.8, opening), 0.5 + 0.5 * sin(across));
  float deepHere = 0.55 + 0.45 * spurWave;
  float pastTheSpurs = smoothstep(spursEnd - 3.0, spursEnd + 4.0, along);
  float betweenSpurs = smoothstep(begins, begins + 7.0, along) * (1.0 - pastTheSpurs);
  // (the deepest run on across the terrace as chutes of sand, and over the drop-off's lip)
  float chute = CHUTE_SHARE * smoothstep(0.35, 0.6, spurWave) * pastTheSpurs
    * (1.0 - smoothstep(DROP_OFF_BEGINS + 10.0, DROP_OFF_BEGINS + 26.0, along));
  return bed * (deepHere * betweenSpurs + chute) * smoothstep(0.08, 0.3, exposure);
}
