import { lengthOfSides } from '../core/maths';

/** Where the player's eye is. */
export interface Eye {
  x: number;
  y: number;
  z: number;
}

/**
 * Moves the eye level for `dt` seconds at a speed, so much of it forward and so much to the right of the way
 * it looks, and no further from the atoll's centre than `farthest`.
 */
export function moveLevel(
  eye: Eye,
  yaw: number,
  forward: number,
  sideways: number,
  speed: number,
  dt: number,
  farthest: number,
): void {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  eye.x += (forwardX * forward + rightX * sideways) * speed * dt;
  eye.z += (forwardZ * forward + rightZ * sideways) * speed * dt;

  const fromCentre = lengthOfSides(eye.x, eye.z);
  if (fromCentre > farthest) {
    eye.x *= farthest / fromCentre;
    eye.z *= farthest / fromCentre;
  }
}
