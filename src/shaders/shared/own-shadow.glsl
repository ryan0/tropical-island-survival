// The player's own shadow: how much of the sun's light his body lets by to a point.
//
// A person on a beach or in the shallows sees his shadow all the time, and in water it tells him how deep the
// floor lies: it leaves him at the waterline and lands on the floor the further off the deeper the floor is.
// His body is taken for a rod from foot to head, broader at the shoulders (player/body.ts says where it is:
// upright when he stands or wades, level when he swims), and the shadow is worked out for each point by following the
// sun's light back from the point: straight in air, and for a point under the sea up through the water as
// the water bends it, and on from the surface straight. So it is the sun's light that it takes, as any shadow
// does: what is in shadow already is no darker for it, a cloud takes it away, and under water it is filled in
// as every shadow is (light-net.glsl, sunlight-under-water.ts).
// (Not through the shadows' own picture: that is drawn afresh only now and then, and a shadow that moves with
// every step would have every palm drawn into it every frame.)
//
// Needs the uniforms uBodyFoot and uBodyHead (the two ends of the rod; the head lies far under the world when
// there is no body to see, as when flying), uSunDirection (towards the sun, one long), uSeaLevel and
// uOwnShadowShare (how strong the shadow is drawn: 1, but for a debug slider).

// The body's shape, as its half width (m): at the feet, and at the shoulders, which are this share of the way
// up; and how much narrower the head is than the shoulders. Broad and plain: a figure with a neck and a round
// head, sharply edged, was a cut-out that drew the eye, and what is wanted is a shadow one hardly looks at.
const vec2 BODY_HALF_WIDE = vec2(0.21, 0.27);
const float SHOULDERS_AT = 0.72;
const float HEAD_NARROWER = 0.45;
// How soft the shadow's edge is: this wide (m) at the body, wider by the second for each metre the light has
// come from the body, and by the third for each metre of water it comes down through, which ripples spread it
// over. (The sun alone would blur it a hundredth of that. But the body it is thrown by is not this rod: it has
// arms that swing and it moves, and a sharp edge claims a shape the rod has not got.)
const vec3 SHADOW_SOFT = vec3(0.1, 0.07, 0.1);
// How much of the sun's light the shadow takes at its darkest, at its whole strength (uOwnShadowShare is 1,
// but for a debug slider).
const float OWN_SHADOW_TAKES = 0.6;
// No shadow is looked for further from the body than this, along the level (m); and none is drawn while the
// sun stands lower than the first of these (the sine of its height: a shadow a hundred strides long is never
// seen whole), in full from the second.
const float OWN_SHADOW_WITHIN = 12.0;
const vec2 OWN_SHADOW_SUN_ABOVE = vec2(0.1, 0.24);
// How light bends going into water: as in raised-through-surface.glsl.
const float SUN_BENT_INTO_WATER = 0.75;

// How near two straight pieces come to one another, one from a to b and the other from c to d; and second, the
// share of the way from c to d at which they come nearest.
vec2 nearestBetween(vec3 a, vec3 b, vec3 c, vec3 d) {
  vec3 first = b - a;
  vec3 second = d - c;
  vec3 apart = a - c;
  float firstLong = max(dot(first, first), 1e-6);
  float secondLong = max(dot(second, second), 1e-6);
  float together = dot(first, second);
  float alongFirst = clamp((together * dot(second, apart) - dot(first, apart) * secondLong)
    / max(firstLong * secondLong - together * together, 1e-6), 0.0, 1.0);
  float alongSecond = clamp((together * alongFirst + dot(second, apart)) / secondLong, 0.0, 1.0);
  alongFirst = clamp((together * alongSecond - dot(first, apart)) / firstLong, 0.0, 1.0);
  return vec2(length(apart + first * alongFirst - second * alongSecond), alongSecond);
}

// The body's half width at a share of the way from foot to head (m).
float bodyHalfWidthAt(float wayUp) {
  return mix(BODY_HALF_WIDE.x, BODY_HALF_WIDE.y, smoothstep(0.0, SHOULDERS_AT, wayUp))
    * (1.0 - HEAD_NARROWER * smoothstep(SHOULDERS_AT, 1.0, wayUp));
}

// The share of the sun's light that reaches a point past the player's body: 1 where it throws no shadow.
float sunPastOwnBody(vec3 point) {
  vec2 fromBody = point.xz - 0.5 * (uBodyFoot.xz + uBodyHead.xz);
  float sunUp = smoothstep(OWN_SHADOW_SUN_ABOVE.x, OWN_SHADOW_SUN_ABOVE.y, uSunDirection.y);
  float let = 1.0;
  // (arithmetic only, with no picture read: it may sit in a branch)
  if (dot(fromBody, fromBody) < OWN_SHADOW_WITHIN * OWN_SHADOW_WITHIN && sunUp > 0.0) {
    // Back along the light: through the water to the surface, for a point under the sea, and on through the air.
    float under = max(uSeaLevel - point.y, 0.0);
    float upInWater = sqrt(1.0 - SUN_BENT_INTO_WATER * SUN_BENT_INTO_WATER * (1.0 - uSunDirection.y * uSunDirection.y));
    vec3 inWater = vec3(uSunDirection.x * SUN_BENT_INTO_WATER, upInWater, uSunDirection.z * SUN_BENT_INTO_WATER);
    vec3 leavesSea = point + inWater * (under / upInWater);
    vec2 inTheWater = nearestBetween(point, leavesSea, uBodyFoot, uBodyHead);
    vec2 inTheAir = nearestBetween(leavesSea, leavesSea + uSunDirection * 40.0, uBodyFoot, uBodyHead);
    // (how far the light passes outside the body's own outline, by whichever stretch of it passes nearer)
    float clear = min(inTheWater.x - bodyHalfWidthAt(inTheWater.y), inTheAir.x - bodyHalfWidthAt(inTheAir.y));
    float fromBodysFoot = length(point - uBodyFoot);
    float soft = SHADOW_SOFT.x + SHADOW_SOFT.y * fromBodysFoot + SHADOW_SOFT.z * under;
    let = 1.0 - OWN_SHADOW_TAKES * uOwnShadowShare * sunUp * (1.0 - smoothstep(-soft, soft, clear));
  }
  return let;
}
