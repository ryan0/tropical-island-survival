// Where the wind breaks a crest near the eye, and what that whitecap comes to: the heap of froth that is breaking, and the
// foam it leaves behind it. (Far off they are dashes of white that stand up: far-white-horses.glsl. All are laid on the
// water's colour by whitecaps-laid-on.glsl.)
//
// Goes by lagoon.glsl, lying-foam.glsl and ripples.glsl. Sets whitecapHere; and whitecaps and sheltered, which the far ones
// go by too.

// What the wind draws out is read from its pattern so many times a metre, across the wind and along it.
const vec2 WIND_STREAKS_A_METRE = vec2(0.16, 0.07);
// A crest breaks where it stands so many typical heights over the sea, as the first of them do and in a high wind.
const vec2 WHITECAPS_BREAK_AT = vec2(5.2, 3.5);
// (In the wind that raises the first of them only the very highest crests break, so much higher, and by the second number,
// a wind's strength, all that should: they came at once, sheets of white as wide as in a fresh breeze.)
const vec2 WHITECAPS_FIRST_ARE_FEW = vec2(3.0, 0.70);
// (Towards water that has none a crest must stand so much higher, or the last patch of foam ended at a line, cut with a
// rule.)
const float WHITECAPS_GIVE_OUT = 9.0;
// How high it stands goes by the large ripples, and by the long and the middling ones for these shares.
const float WHITECAPS_BY_LONG = 1.1;
const float WHITECAPS_BY_MEDIUM = 0.35;
// The chop has this share, for each of its own typical heights that it stands over the sea, and the crest has so much higher
// to stand for it.
const float WHITECAPS_BY_CHOP = 2.3;
const float CHOP_BREAKS_LATER = 1.9;
// A crest spills down its front, and what it leaves lies on its back: the white is so many typical heights the likelier for
// each unit of the chop's slope down the wind, and the foam left behind for each up it.
const float WHITECAPS_SPILL = 4.0;
const float WHITECAPS_LEFT_ON_BACKS = 5.0;
// (and the ripples on it only so much of theirs: they tear the crest's edge, and do not break by themselves)
const float RIPPLES_BREAK_ON_CHOP = 0.55;
// So far behind the crest the foam it leaves is looked for.
const float WHITECAPS_TRAIL = 1.7;
// The breaking crest is a heap of froth, white all over along its top and torn down its front, by how far the water slopes
// down the wind there (from the first of WHITECAPS_TORN_ON_SLOPES to the second). It begins so many typical heights past
// breaking, higher down the front; its edge is ragged by the small net of foam and the finest, more so down the front, and
// there by the streaks along the wind; and it comes to its full white over so many more, slowly up the back, where a real
// one thins into the water, and sooner down the front. (White over front and top alike, a crest near the eye was a hill
// under snow; torn over its top as well, small crests lost the bright line that photographs have; torn by the streaks above
// all, the front was three white tongues with bare water between them, where a real one is one bank with a ragged foot; and
// as quick to its white up the back as down the front, it was cut from paper.)
const vec2 WHITECAPS_TORN_ON_SLOPES = vec2(0.03, 0.23);
const vec2 WHITECAPS_BEGIN = vec2(-0.3, 2.1);
const vec2 WHITECAPS_RAGGED = vec2(2.2, 1.6);
const float WHITECAPS_RAGGED_DOWN_FRONT = 2.2;
const float WHITECAPS_STREAKED_DOWN_FRONT = 2.0;
const vec2 WHITECAPS_COME_OVER = vec2(2.6, 1.7);
// Its lumps are the billows of white water, a picture laid so many times to a metre, which go down the wind with the crest
// at so many metres a second. They tear its edge by so many typical heights and tilt it by so much, and their creases are
// as deep and as shallow as these. (Without them it was a smooth white sheet, however ragged its edge.)
const float WHITECAP_BILLOWS_A_METRE = 0.45;
const float WHITECAP_ROLLS = 1.2;
const float WHITECAP_BILLOWS_TEAR = 4.0;
const float WHITECAP_BILLOWS_TILT = 4.5;
const vec2 WHITECAP_CREASED = vec2(0.15, 0.75);
// Down its front the bank greys from its white top to its foot, where it is this share as light in its creases, over so many
// typical heights: so it stands, a heap with a side in shade. (A shade cast on the water before it was tried, and was a
// line of ink drawn round every patch.)
const float WHITECAP_FOOT_OVER = 4.5;
const float WHITECAP_FOOT = 0.10;
// The foam left behind comes on over so many typical heights before the crest breaks and after: far wider than the crest. (In
// the weather service's photographs of a force 5 to 7 sea it is a wide patch of fine net, with the blue in every mesh. And
// hardly before it: a crest that nearly broke left a scrap of net on water that had never been white.)
const vec2 WHITECAPS_LEFT_OVER = vec2(0.4, 1.6);
// How much thinner a white horse's foam is in sheltered water than on the open sea.
const float SHELTERED_FOAM_THINNER = 0.45;
// (A wave a hand high leaves next to none: its nets of old foam lay on the lagoon like doilies.)
const float LAGOON_FOAM_THINNER = 0.85;
// And so many typical heights higher a crest must stand there before it breaks.
const float SHELTERED_BREAKS_LATER = 0.9;
// (and so much more in the lagoon, whose waves stand a hand high: few of them break, and those a little)
const float LAGOON_BREAKS_LATER = 1.5;

// Where the wind may break a crest (far-white-horses.glsl has the far ones), and how near breaking it is.
#ifdef WATER_HAS_WHITECAPS
// Near the eye it is the ripples' own crests that break, where a large one stands on a long one's back: how high the water
// stands, in typical heights. The two run at their own paces, so a crest is that high for a second or two.
// (And where the mesh has the wind's chop, it is the chop's crests.)
float stands = (ripplesLarge.z + WHITECAPS_BY_LONG * ripplesLong.z + WHITECAPS_BY_MEDIUM * ripplesMedium.z)
  / RIPPLES_TYPICAL_HEIGHT * mix(1.0, RIPPLES_BREAK_ON_CHOP, ofChop) + WHITECAPS_BY_CHOP * chopStands;
float downTheWind = dot(waveNormal.xz, WIND_DIR) * ofChop;
// (what it leaves lies behind it, where the water still falls away from the crest)
float behindIt = stands + WHITECAPS_TRAIL * ripplesLarge.x / RIPPLES_TYPICAL_HEIGHT - WHITECAPS_LEFT_ON_BACKS * downTheWind;
stands += WHITECAPS_SPILL * downTheWind;
float whitecaps = smoothstep(WHITECAPS_FROM_WIND, 1.0, uWind);
float firstAreFew = WHITECAPS_FIRST_ARE_FEW.x
  * (1.0 - smoothstep(WHITECAPS_FROM_WIND, WHITECAPS_FIRST_ARE_FEW.y, uWind));
float breaksAt = mix(WHITECAPS_BREAK_AT.x, WHITECAPS_BREAK_AT.y, whitecaps) + CHOP_BREAKS_LATER * ofChop + firstAreFew;
bool mayBreak = max(stands, behindIt) > breaksAt - WHITECAPS_LEFT_OVER.x && cameraDistance < CHOP_IS_MESHES.y;
// (Most of the sea is nowhere near it, and is spared the rest.)
float sheltered = 0.0;
bool mayHaveWhitecaps = mayBreak;
#ifndef WATER_STANDS_STEEP
mayHaveWhitecaps = mayHaveWhitecaps || cameraDistance > WHITECAPS_ARE_FAR.x;
#endif
if (mayHaveWhitecaps) {
  sheltered = max(inLagoon, step(reefDistance, FORE_REEF_BEGINS - 2.0));
  float openSeaWhitecaps = smoothstep(FORE_REEF_BEGINS + 5.0, FORE_REEF_BEGINS + 21.0, reefDistance)
    * smoothstep(1.0, 2.6, waterDepth);
  float reefFlatWhitecaps = (1.0 - smoothstep(CREST_BEGINS - 20.0, CREST_BEGINS - 8.0, reefDistance))
    * smoothstep(0.5, 1.1, waterDepth);
  float lagoonWhitecaps = smoothstep(1.6, 3.6, waterDepth);
  // (None where a swell stands up to break: they ran straight up its face, and it whitens in a way of its own.)
  float haveThemHere = mix(openSeaWhitecaps, mix(reefFlatWhitecaps, lagoonWhitecaps, inLagoon), sheltered)
    * (1.0 - smoothstep(0.25, 0.60, waveHeight));
  whitecaps *= haveThemHere;
  breaksAt = mix(WHITECAPS_BREAK_AT.x, WHITECAPS_BREAK_AT.y, whitecaps) + CHOP_BREAKS_LATER * ofChop + firstAreFew
    + SHELTERED_BREAKS_LATER * sheltered + LAGOON_BREAKS_LATER * inLagoon + WHITECAPS_GIVE_OUT * (1.0 - smoothstep(0.0, 0.4, haveThemHere));
  mayBreak = mayBreak && whitecaps > 0.003;
}
#endif

// What a whitecap near the eye comes to here: x how much of the water it hides, y how full of its bubbles the water is,
// z how far its froth faces the sun, w how far it stands out of its creases. A white crest where it is fresh, a net as
// it thins, drawn out in streaks along the wind, and a pale veil from far off.
// (It is worked out here, whole, and laid on the colour at the end. Worked out there, the dozen numbers it goes by were
// carried through the mirror and the colouring, and cost every dot of the sea a twentieth more, whitecap or not.)
vec4 whitecapHere = vec4(0.0, 0.0, 1.0, 1.0);
#ifdef WATER_HAS_WHITECAPS
if (mayBreak) {
  vec2 netFrom = drawnOutAlongWind(laceFrom);
  vec2 netStepX = drawnOutAlongWind(laceStepX);
  vec2 netStepY = drawnOutAlongWind(laceStepY);
  vec4 lacesSmall = smallLaceAt(netFrom, netStepX, netStepY);
  vec4 lacesFine = fineLaceAt(netFrom, netStepX, netStepY);
  vec4 windStreaks = detailAt(alongAndLeft(xz, WIND_DIR).yx * WIND_STREAKS_A_METRE + uTime * vec2(0.008, 0.02),
    alongAndLeft(pixelStepX, WIND_DIR).yx * WIND_STREAKS_A_METRE,
    alongAndLeft(pixelStepY, WIND_DIR).yx * WIND_STREAKS_A_METRE);
  vec4 billows = texture2DGradEXT(uBillows, (laceFrom - WIND_DIR * uTime * WHITECAP_ROLLS) * WHITECAP_BILLOWS_A_METRE,
    laceStepX * WHITECAP_BILLOWS_A_METRE, laceStepY * WHITECAP_BILLOWS_A_METRE);
  float downFront = smoothstep(WHITECAPS_TORN_ON_SLOPES.x, WHITECAPS_TORN_ON_SLOPES.y, downTheWind);
  float raggedAt = breaksAt + mix(WHITECAPS_BEGIN.x, WHITECAPS_BEGIN.y, downFront)
    + dot(WHITECAPS_RAGGED, vec2(0.5 - lacesSmall.b, 0.45 - lacesFine.a)) * (1.0 + WHITECAPS_RAGGED_DOWN_FRONT * downFront)
    + WHITECAPS_STREAKED_DOWN_FRONT * downFront * (0.5 - windStreaks.b)
    + WHITECAP_BILLOWS_TEAR * (0.55 - billows.a);
  // (the crest that is breaking now, which is white all through, and how far above the foot of its front this is)
  float fresh = smoothstep(raggedAt, raggedAt + mix(WHITECAPS_COME_OVER.x, WHITECAPS_COME_OVER.y, downFront), stands);
  float aboveFoot = mix(1.0, smoothstep(0.0, WHITECAP_FOOT_OVER, stands - raggedAt), downFront);
  float leftBehind = smoothstep(breaksAt - WHITECAPS_LEFT_OVER.x, breaksAt + WHITECAPS_LEFT_OVER.y, behindIt);
  float windFoam = max(fresh, WHITECAPS_LEAVE * leftBehind * (1.0 - mix(SHELTERED_FOAM_THINNER * sheltered, LAGOON_FOAM_THINNER, inLagoon)));
  float dotAcross = dotOfSeaAcross(pixelStepX, pixelStepY);
  float hides = max(whatWhitecapsLeave(windFoam, lacesSmall, lacesFine, windStreaks.b, billows.a, dotAcross, inLagoon), fresh)
    * smoothstep(0.03, 0.12, waterDepth);
  // (It is a heap of froth: lumps that face the sun and lumps that do not.)
  vec2 lumps = lacesSmall.rg + lacesFine.rg - 1.0 + (billows.rg - 0.5) * WHITECAP_BILLOWS_TILT;
  float outOfCreases = smoothstep(WHITECAP_CREASED.x, WHITECAP_CREASED.y, billows.a) * mix(WHITECAP_FOOT, 1.0, aboveFoot);
  whitecapHere = vec4(hides, windFoam, frothFacesSun(waveNormal, lumps), mix(1.0, outOfCreases, fresh));
}
#endif
