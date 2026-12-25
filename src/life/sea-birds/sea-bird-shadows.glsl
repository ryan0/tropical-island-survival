// The shadow of a flying bird on the ground (sea-bird-shadows.ts): its body and its two bent wings, blurred by how far
// it has come, for the sun is a disc and not a point.

// The bird's outline, for a white tern and a noddy alike (sea-bird-shapes.ts; metres): how long and wide its body is, how
// far out its wings reach and bend, how broad they are, and where their middle line runs.
const vec2 HALF_BODY = vec2(0.13, 0.026);
const float WINGS_REACH = 0.385;
const float WRIST = 0.155;
const float HALF_CHORD = 0.047;
const float WRIST_AHEAD = 0.03;
const float TIP_BEHIND = 0.066;
// The lamp's light left in the darkest of it: a bird lets some through its wings.
const float MOST_TAKEN = 0.85;

// How much of a dot's view of the lamp a strip takes, from `from` to `to` as seen from there, when the lamp is so wide.
float takenByStrip(float from, float to, float lampAcross) {
  return clamp(to / lampAcross + 0.5, 0.0, 1.0) - clamp(from / lampAcross + 0.5, 0.0, 1.0);
}

vec3 changedLight(vec3 fromLamp, vec3 fromSky) {
  float lampAcross = max(vThrown.x * SUN_ACROSS, 0.01);
  float ahead = vUnderBird.x;
  float out_ = abs(vUnderBird.y) / vThrown.y;
  float onHand = clamp((out_ - WRIST) / (WINGS_REACH - WRIST), 0.0, 1.0);
  float middle = mix(WRIST_AHEAD * min(out_ / WRIST, 1.0), -TIP_BEHIND, onHand * onHand);
  float halfChord = HALF_CHORD * mix(1.0, 0.15, onHand * onHand);
  float wings = takenByStrip(ahead - middle - halfChord, ahead - middle + halfChord, lampAcross);
  wings *= takenByStrip(-WINGS_REACH - out_, WINGS_REACH - out_, lampAcross);
  float body = takenByStrip(ahead - HALF_BODY.x, ahead + HALF_BODY.x, lampAcross);
  body *= takenByStrip(vUnderBird.y - HALF_BODY.y, vUnderBird.y + HALF_BODY.y, lampAcross);
  float taken = MOST_TAKEN * max(wings, body);
  // (nothing of it is left at the card's edge)
  taken *= 1.0 - smoothstep(0.8 * HALF_CARD, HALF_CARD, max(abs(vUnderBird.x), abs(vUnderBird.y)));
  return (fromLamp * (1.0 - taken) + fromSky) / max(fromLamp + fromSky, vec3(1e-3));
}
