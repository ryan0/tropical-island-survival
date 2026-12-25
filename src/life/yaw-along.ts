/**
 * How far a creature whose shape has its nose towards +x is turned about the upright axis for the nose to point
 * along (x, z): such a turn carries +x to (cos, 0, -sin).
 */
export function yawAlong(x: number, z: number): number {
  return Math.atan2(-z, x);
}
