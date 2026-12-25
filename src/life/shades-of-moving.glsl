// The shade of an animal on the ground (shades-of-moving.ts).
//
// uShade is the model seen from above, dot by dot: how much of the sky it hides from the ground there (red); from how low
// (green) to how high (blue) it stands over it, as shares of its height; and whether it stands there at all (alpha). The
// lamp's shadow is found from the last three: from a dot of the ground the light is followed back towards the lamp, length
// by length up to the animal's own height, and where one of them is in the animal the light does not come through.

uniform sampler2D uShade;
uniform float uDaylight;

// The light of the sky goes down to so much where the animal hides all of it, and the lamp's with it, for the lit sand
// round about throws light under it from the side; and this share of the lamp's light is taken by its shadow.
const float SKY_LEFT = 0.42;
const float LAMP_LEFT_UNDER_IT = 0.80;
const float SHADOW_TAKES = 0.90;
// The lowest lamp a shadow is worked out for (the upward part of the way to it): lower, it would run off the card.
const float LOWEST_LAMP = 0.42;
// How soft an edge the shadow has, as a share of the animal's height.
const float SOFT = 0.06;
// The way through the animal's height is cut in lengths. Each crosses about a leg's breadth of ground (m), or a dot of the
// screen where that is more: up close by a low sun they are the most there are, by a high one half that, and four metres off
// a quarter. (With 16 always, legs by a low sun threw rows of dots; with 48 always, the phone paid for what no eye sees.)
const float FINEST_ON_GROUND = 0.0024;
const float LEAST_LENGTHS = 6.0;
const int MOST_LENGTHS = 48;

vec4 shadeAt(vec2 underModel) {
  return texture2D(uShade, (underModel - SHADE_FROM) / SHADE_ACROSS);
}

// How much of the light the animal takes on one length of its way, whose middle is `up` (a share of the animal's height)
// over this place and which goes `reach` to each side of it: all, if what stands there is as high as any of that length.
float standsInLight(vec2 underModel, vec2 towardsLamp, float up, float reach) {
  vec4 stands = shadeAt(underModel + towardsLamp * up);
  return stands.a * smoothstep(-SOFT, SOFT, stands.b + reach - up) * smoothstep(-SOFT, SOFT, up + reach - stands.g);
}

vec3 changedLight(vec3 fromLamp, vec3 fromSky) {
  // (where the light is, on the level, by the time it is as high as the animal)
  vec2 towardsLamp = vTowardsLamp.xz * TALL / max(vTowardsLamp.y, LOWEST_LAMP);
  // (how wide a dot of the screen is on the ground here)
  vec2 right = dFdx(vUnderModel);
  vec2 down = dFdy(vUnderModel);
  float dotOnGround = sqrt(abs(right.x * down.y - right.y * down.x));
  float lengths = clamp(length(towardsLamp) / max(dotOnGround, FINEST_ON_GROUND), LEAST_LENGTHS, float(MOST_LENGTHS));
  float shadow = 0.0;
  for (int i = 0; i < MOST_LENGTHS; i++) {
    float up = (float(i) + 0.5) / lengths;
    if (up > 1.0 || shadow > 0.9) break;
    shadow = max(shadow, standsInLight(vUnderModel, towardsLamp, up, 0.5 / lengths));
  }
  shadow = smoothstep(0.15, 0.85, shadow);
  // (nothing of it is left at the card's edge)
  vec2 onCard = (vUnderModel - SHADE_FROM) / SHADE_ACROSS;
  vec2 fromEdge = min(onCard, 1.0 - onCard);
  shadow *= smoothstep(0.0, 0.08, min(fromEdge.x, fromEdge.y));

  float hidden = shadeAt(vUnderModel).r * mix(SHARE_BY_NIGHT, 1.0, uDaylight);
  vec3 lampLeft = fromLamp * (1.0 - SHADOW_TAKES * shadow) * mix(1.0, LAMP_LEFT_UNDER_IT, hidden);
  vec3 left = (lampLeft + fromSky * mix(1.0, SKY_LEFT, hidden)) / max(fromLamp + fromSky, vec3(1e-3));
  return mix(vec3(1.0), left, vSeen);
}
