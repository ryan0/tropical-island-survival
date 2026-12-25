// How much the water hides of what is under it.
//
// Goes by looking-through.glsl, what-is-behind.glsl, wind-on-water.glsl, surface-tilt.glsl and lying-foam.glsl. Sets
// opacity.

// Where the swell breaks the water is churned up and never quite clear: it is this much cloudier than clear
// water (water-veil.glsl's hiddenByWater).
const float CHURNED_CLOUDIER = 0.8;
// And a fresh wind beats air into all of it: so much cloudier, for each time the usual breeze. (In a gale the reef lay as
// clear as in a calm, under waves of glass.)
const float CLOUDIER_IN_FRESH_WIND = 0.9;
// Water with foam on it hides so much at the most, for the bubbles in it.
const float FOAMY_WATER_HIDES = 0.35;

// By degrees, with how much water lies in front of the very thing that is behind this spot (water-veil.glsl):
// the wave's own, and then the sea down to the thing, along the bent line. So a coral head is hidden by the
// water over the head and not by the depth of the sand beside it, and a pool's walls fade as they go down.
// (A film of water a few centimetres deep on the sand is all but invisible: no tint, no dark edge.)
// (Where the swell breaks the water is churned up and never quite clear: cloudier, by the same rule. As a veil
// of its own that came in with the first metre of depth, every swell crossing the crest turned from clear to
// turquoise as it passed.)
float churnedUp = smoothstep(CREST_BEGINS + 10.0, CREST_BEGINS + 20.0, reefDistance)
  * (1.0 - smoothstep(FORE_REEF_BEGINS + 12.0, FORE_REEF_BEGINS + 24.0, reefDistance));
float metresInFront = pathInLift + (1.0 - seesThrough) * depthBehind / max(wayDown, LEAST_WAY_DOWN);
float opacity = mix(0.07, 1.0, hiddenByWater(metresInFront, 1.0 + CHURNED_CLOUDIER * churnedUp
  + CLOUDIER_IN_FRESH_WIND * freshWind))
  * smoothstep(0.0, 0.4, waterDepth);
// (a wave the light comes through still hides what is behind it)
opacity = max(opacity, lightThrough * mix(FACE_HIDES, SHORE_FACE_HIDES, onShore));
// Water with foam on it has bubbles in it and is a little cloudy. (Only a little: what hides the floor is the foam that is
// drawn: foam.glsl. Made all but opaque wherever foam might be, it was a dark green rim round all that is white, and filled
// every hole in it.)
opacity = max(opacity, FOAMY_WATER_HIDES * smoothstep(0.1, 0.8, waveFoam) * smoothstep(0.06, 0.4, waterDepth));
