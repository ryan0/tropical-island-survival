// The white mass stands in the way of half the sky for the water at its foot: how much light it takes there, how soon that is
// over, in heights of the wave, and how far before the crest the foot lies.
const float FOOT_SHADE = 0.45;
const float FOOT_SHADE_ENDS = 1.6;
const float FOOT_LIES_AHEAD = 0.9;

float heightsToFoot = max(vWaveAhead.x - FOOT_LIES_AHEAD * vWaveAhead.y, 0.0) / max(vWaveAhead.y, 0.1);
// (Not the shore's: those are told to be white all along, broken or not, and a dark belt ran before them.)
float beforeWhite = smoothstep(0.6, 1.0, vWaveAhead.x / max(FOOT_LIES_AHEAD * vWaveAhead.y, 0.1)) * smoothstep(0.2, 0.8, vWaveAhead.z)
  * smoothstep(0.0, 0.8, vWaveAhead.w) * (1.0 - ofShore(metresOffBeach));
colour *= 1.0 - FOOT_SHADE * exp(-FOOT_SHADE_ENDS * heightsToFoot) * beforeWhite * (1.0 - max(whiteMass, isFace));
