// Where the picture of the foam holds a spot of the sea (foam-picture.ts). The picture is a strip that follows the
// ocean beach: across it is the distance off the shoreline, from a little way up the beach out past where waves break,
// and along it the way round the atoll. Only a stretch of the shore is held at a time, the one abreast of the eye; the
// picture goes round and round the atoll, so that a spot is always held by the same dot, whichever stretch is held.
//
// Needs FOAM_ALONG and FOAM_ACROSS (metres), FOAM_UP_BEACH and FOAM_TIMES_ROUND, which foam-picture.ts gives out, and
// FULL_TURN (shaders/shared/turns).

uniform float uFoamCentre;    // the direction from the atoll's centre of the middle of the stretch held

// The picture's own metres along the shore for each radian round the atoll: true ones about where the waves break.
const float FOAM_ALONG_A_RADIAN = FOAM_ALONG * FOAM_TIMES_ROUND / FULL_TURN;

vec2 foamPicturePlace(float th, float offshore) {
  return vec2(th * FOAM_TIMES_ROUND / FULL_TURN, (offshore + FOAM_UP_BEACH) / FOAM_ACROSS);
}

// How far the picture is to be gone by there: 1 inside the stretch it holds, fading to 0 over the last metres of it.
const float FOAM_EDGE_FADES_OVER = 14.0;
float heldByFoamPicture(float th, float offshore) {
  float fromCentre = abs(fract((th - uFoamCentre) / FULL_TURN + 0.5) - 0.5) * FULL_TURN * FOAM_ALONG_A_RADIAN;
  return clamp((0.5 * FOAM_ALONG - fromCentre) / FOAM_EDGE_FADES_OVER, 0.0, 1.0)
    * clamp((FOAM_ACROSS - FOAM_UP_BEACH - offshore) / FOAM_EDGE_FADES_OVER, 0.0, 1.0)
    * step(-FOAM_UP_BEACH, offshore);
}
