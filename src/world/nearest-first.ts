// Plants are drawn the nearest first, whatever kind they are. three.js puts what is solid in order
// by shader first and by distance only within one, so that a far tree was coloured in full and then
// covered by the hedge that stood before the eye. What a graphics card finds behind something drawn
// already it leaves uncoloured: on the phone, whose card cannot tell beforehand what a cut-out leaf
// hides, that is the only saving there is among leaves.

/** Things within so many metres of one another keep three.js's own order, by shader: each change of shader costs the program time. */
const STEP = 8;
/** (all of them before the ground, which stands at 1: terrain-tiles.ts) */
const BEFORE_THE_GROUND = 0.99;
const FURTHEST_STEP = 100;

/** Where a thing that stands so far from the eye (m) comes in the order things are drawn: three.js's `renderOrder`. */
export function drawnInTurn(distance: number): number {
  const step = Math.min(FURTHEST_STEP, Math.max(0, Math.floor(distance / STEP)));
  return (step / FURTHEST_STEP) * BEFORE_THE_GROUND;
}

/** How far that distance may change before `drawnInTurn` does (m). */
export function staysInTurnFor(distance: number): number {
  const intoStep = distance - Math.floor(distance / STEP) * STEP;
  if (distance < STEP) return STEP - distance;
  return distance >= FURTHEST_STEP * STEP
    ? distance - FURTHEST_STEP * STEP
    : Math.min(intoStep, STEP - intoStep);
}
