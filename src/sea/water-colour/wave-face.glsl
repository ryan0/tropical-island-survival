// The patterns of a wave's face: the lines that run up it, and the ripples pressed together on it.
//
// Goes by ripples.glsl. Sets faceLine and faceRipplesSlope, which tilt the surface (surface-tilt.glsl) and shade the water
// (colour-of-the-water.glsl); fallingStreak, for foam that runs down; awayFromSeam; and how three measures change from dot
// to dot, for white-water.glsl to read by (alongShoreSteps, offBeachSteps, heightSteps).

// The lines that run up a wave's face: how many times the detail texture goes round the atoll for them (one line
// to some 20 cm of the wave's length). And they come in stretches: the least of them there is, between stretches, as a share
// of the most.
// (Tilted and shaded twice as much, and the same along the whole wave, the face was a pleated curtain: dark bands a stride
// apart from end to end, where a real face is glass with a few fine lines drawn up it here and there.)
const float FACE_LINES_ROUND = 816.0 / FULL_TURN;
const float FACE_LINES_BETWEEN = 0.15;
// And it has ripples of its own. (Without them a face was a smooth sheet of coloured glass between a rippled sea before
// it and a rippled sea behind.) The picture of ripples read twice more, the second time finer and the other way about, laid
// out along the shore, its waves running up the face. How many metres of shore go to a radian; how high a ripple is, as a
// share of its length (a wave presses the ripples together up its face: as long one way as the other, they were scratches;
// and at less than a third, seen along the wave, soft streaks, as if the eye had moved); how far the broad and the fine lean
// over to one side; how many times to a metre up the face, broad and fine; and how steep they are, and by how much more or
// less in patches.
const float FACE_RIPPLES_ROUND = 300.0;
const float FACE_RIPPLES_LONG = 0.62;
const vec2 FACE_RIPPLES_LEAN = vec2(-0.10, 0.45);
const float FACE_RIPPLES_BROAD = 0.16;
const float FACE_RIPPLES_FINE = 0.95;
const vec2 FACE_RIPPLES_STEEP = vec2(0.8, 2.0);
const vec2 FACE_RIPPLES_PATCHY = vec2(0.5, 1.4);

// (Each group is read in a branch of its own, by steps worked out before it: detailAt. The foam's own are read where
// the foam is drawn, in foam.glsl: read here, some twenty numbers of theirs were carried through the mirror and the
// colouring, where the most are held at once, and that cost every dot of the sea, foam or not.)

// Readings laid out along the shore have a seam on the west side of the atoll (direction = +-pi), so they are faded out
// just there. (Only the two meshes the waves move have a shore to be laid along: the flat sheets are compiled without.)
float awayFromSeam = smoothstep(0.0, 0.08, HALF_TURN - abs(directionFromCentre));
float faceLine = 0.0;
float fallingStreak = 0.5;
#ifdef WATER_STANDS_STEEP
vec2 alongShoreSteps = vec2(dFdx(directionFromCentre), dFdy(directionFromCentre));
vec2 offBeachSteps = vec2(dFdx(metresOffBeach), dFdy(metresOffBeach));
vec2 heightSteps = vec2(dFdx(overSeaLevel), dFdy(overSeaLevel));
// On water that stands steep, by degrees from STEEP_ENOUGH: the lines that run up a wave's face, where the water is drawn
// up it (drawn out up the water's height and fine along the shore); and long low creases laid out along the shore and out
// from it, which the wave has pressed together up its face, leaning over to one side.
vec2 faceRipplesSlope = vec2(0.0);
vec2 onFace = vec2(directionFromCentre * FACE_RIPPLES_ROUND, distanceFromCentre + ripplesFurtherOut);
vec2 onFaceStepX = dFdx(onFace);
vec2 onFaceStepY = dFdy(onFace);
if (steep > STEEP_ENOUGH.x) {
  vec4 faceLines = detailAt(
    vec2(directionFromCentre * FACE_LINES_ROUND, overSeaLevel * 0.05 + metresOffBeach * 0.01 - uTime * 0.012),
    vec2(alongShoreSteps.x * FACE_LINES_ROUND, heightSteps.x * 0.05 + offBeachSteps.x * 0.01),
    vec2(alongShoreSteps.y * FACE_LINES_ROUND, heightSteps.y * 0.05 + offBeachSteps.y * 0.01));
  float standsUp = smoothstep(STEEP_ENOUGH.x, STEEP_ENOUGH.y, steep);
  // (two of the reading's patterns together, so that no one spacing shows; and in stretches, by the broad
  // ripples' own pattern: FACE_LINES_BETWEEN)
  faceLine = (0.6 * faceLines.r + 0.4 * faceLines.g - 0.5) * awayFromSeam * standsUp
    * mix(FACE_LINES_BETWEEN, 1.0, smoothstep(0.38, 0.66, blotchesLarge));
  fallingStreak = mix(0.5, faceLines.a * 0.6 + faceLines.b * 0.4, standsUp);
  vec2 broadly = vec2(FACE_RIPPLES_LONG, 1.0) * FACE_RIPPLES_BROAD;
  vec2 finely = vec2(-FACE_RIPPLES_LONG, 1.0) * FACE_RIPPLES_FINE;
  vec2 leansBroad = vec2(0.0, FACE_RIPPLES_LEAN.x);
  vec2 leansFine = vec2(0.0, FACE_RIPPLES_LEAN.y);
  vec4 faceRipplesBroad = texture2DGradEXT(uRipples,
    ((onFace + leansBroad * onFace.x) * broadly).yx + rippleTime * vec2(0.021, 0.013),
    ((onFaceStepX + leansBroad * onFaceStepX.x) * broadly).yx, ((onFaceStepY + leansBroad * onFaceStepY.x) * broadly).yx);
  vec4 faceRipplesFine = texture2DGradEXT(uRipples,
    ((onFace + leansFine * onFace.x) * finely).yx + rippleTime * vec2(0.031, 0.047),
    ((onFaceStepX + leansFine * onFaceStepX.x) * finely).yx, ((onFaceStepY + leansFine * onFaceStepY.x) * finely).yx);
  vec2 outwards = xz / max(distanceFromCentre, 1e-3);
  vec2 creasedBroad = ripplesAt(faceRipplesBroad, ripplesTurned.x).yx * FACE_RIPPLES_STEEP.x;
  vec2 creasedFine = ripplesAt(faceRipplesFine, ripplesTurned.y).yx * vec2(-1.0, 1.0) * FACE_RIPPLES_STEEP.y;
  vec2 creased = creasedBroad + creasedFine;
  // (their slope along x and z)
  faceRipplesSlope = (outwards * creased.y
    + vec2(-outwards.y, outwards.x) * (FACE_RIPPLES_LONG * creased.x + dot(FACE_RIPPLES_LEAN, vec2(creasedBroad.y, creasedFine.y)))) * awayFromSeam
    * mix(FACE_RIPPLES_PATCHY.x, FACE_RIPPLES_PATCHY.y,
      smoothstep(0.35, 0.65, 0.5 * (blotchesLarge + blotchesMedium)));
}
#endif
