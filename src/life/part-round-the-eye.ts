import { lengthOfSides } from '../core/maths';

type Place = Readonly<{ x: number; y: number; z: number }>;

/** No nearer than this is a creature's own way from the eye told: nearer, it has none. */
const TOO_NEAR_TO_TELL = 0.02;

/**
 * Moves a creature out from the eye, so that none swims through it however straight the two meet: by about
 * `clearance` (m) where they would touch, and by nothing to be seen a few metres off.
 */
export function partRoundTheEye(
  eye: Place,
  place: { x: number; y: number; z: number },
  clearance: number,
): void {
  const apart = lengthOfSides(place.x - eye.x, place.y - eye.y, place.z - eye.z);
  const further = lengthOfSides(apart, clearance) / Math.max(apart, TOO_NEAR_TO_TELL);
  place.x = eye.x + (place.x - eye.x) * further;
  place.y = eye.y + (place.y - eye.y) * further;
  place.z = eye.z + (place.z - eye.z) * further;
}
