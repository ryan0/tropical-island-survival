// Where the puff stands, of whichever kind it is, how large and how thick; and the hard limit on where that may be.
//
// Goes by rollers-puff.glsl and bursts-puff.glsl. Sets middle, its place in the world; height, over the still sea; radius,
// in metres; thick; farRoller, how far it is one of the few that stand for many; and along, the level way along the crest.

// None is lower than so many metres: the roller's on the reef and on the shore, and the froth.
const vec2 ROLLERS_HIGH_AT_LEAST = vec2(0.20, 0.11);
const float FROTH_AT_LEAST = 0.05;
// On the shore the froth is a little lower than on the reef.
const float SHORE_FROTH_LOWER = 0.85;
// Far off few of them are drawn (cloudLevels in breaker-config.ts), and each stood by itself on the white water's edge, like
// trees on a hill: between so many metres from the eye they come to lie so much lower, so many times as wide, and with
// their middles so much further down, in their own radii. A few then make one uneven edge: most of them low and very
// wide, and one here and there higher and less so. (All alike, the edge was a ribbon's.)
const vec2 ROLLERS_FAR = vec2(45.0, 110.0);
const float FAR_ROLLERS_SINK = 0.40;
// Near the eye a puff is gone: one an arm's length away is a wall.
const vec2 PUFFS_FADE = vec2(1.5, 6.0);
// (the small ones on the shore, so much nearer)
const float SHORE_PUFFS_NEARER = 0.4;

vec2 p = mix(rollerPlace, burstPlace, isBurst);
float height = mix(rollerHeight, burstHeight, isBurst);
float radius = max(mix(rollerRadius, burstRadius, isBurst) * waveHeight,
  (1.0 - isBurst) * mix(ofBreak(ROLLERS_HIGH_AT_LEAST, onShore), FROTH_AT_LEAST, isFroth))
  * mix(1.0, SHORE_FROTH_LOWER, isFroth * onShore);
float farRoller = (1.0 - isBurst) * (1.0 - isFroth)
  * smoothstep(ROLLERS_FAR.x, ROLLERS_FAR.y, distance(cameraPosition.xz, p));
float ownFar = ownNumber(ownNow, 3.0);
ownFar *= ownFar;
height -= farRoller * FAR_ROLLERS_SINK * radius;
// (scattered along the crest, too)
vec2 along = vec2(-heading.y, heading.x);
p += along * (ownNumber(own, 7.0) - 0.5) * waveHeight * 0.8 * (1.0 - isFroth);

// The hard limit, as the breaker's own mesh has it.
vec3 rest = vec3(outwards.x * crestPlace.x, uSeaLevel, outwards.y * crestPlace.x);
vec3 displacement = vec3(p.x, uSeaLevel + height, p.y) - rest;
vec3 limited = clamp(displacement, vec3(-20.0, -4.0, -20.0), vec3(20.0, 11.0, 20.0));
vec3 excess = abs(limited - displacement);
float isWithinLimit = (excess.x + excess.y + excess.z < 1e-5) ? 1.0 : 0.0;
vec3 middle = isWithinLimit > 0.5 ? rest + limited : rest;

float thick = mix(rollerThick, burstThick, isBurst) * isWithinLimit
  * smoothstep(PUFFS_FADE.x, PUFFS_FADE.y, distance(cameraPosition, middle) / mix(1.0, SHORE_PUFFS_NEARER, onShore));
