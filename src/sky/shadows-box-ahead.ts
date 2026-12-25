import type { Camera, Vector3 } from 'three';
import { lengthOfSides } from '../core/maths';
import { lightsConfig } from './lights-config';

// Shadows are drawn into a picture (the shadow map) of a square box of the world. On foot the box is 96 m across
// and sits ahead of the camera, where you are looking, so a dot of the map is under 5 cm and palm fronds throw
// sharp dappled shade. The higher the camera, the bigger the box, up to the whole island seen from the air.
// Nothing that casts a shadow moves, so the picture is only redrawn when it has to be: when the box must move
// (in steps of whole dots, so shadows never shimmer) or change size, or when the sun has turned far enough; and
// between two drawings the shadows go by degrees from the one to the other (creeping-shadows.ts).

const { shadows } = lightsConfig;

/** Half the box's width for an eye at a height; `drawn` is what it was last drawn with, 0 before the first. */
export function halfWidthOfBox(eyeHeight: number, drawn: number): number {
  const wanted = shadows.halfWidthAtGround + eyeHeight * shadows.halfWidthPerMetreOfHeight;
  const sizes: readonly number[] = shadows.boxHalfWidths;
  let size = 0;
  while (size < sizes.length - 1 && sizes[size] < wanted) size++;
  const half = sizes[size];
  if (drawn === 0 || half === drawn) return half;
  const nearer = sizes[Math.min(size, sizes.indexOf(drawn))];
  return Math.abs(wanted - nearer) < shadows.sizeSlack ? drawn : half;
}

/**
 * Puts the box's middle on the ground ahead of the camera: where the view meets the ground, but no further than a
 * share of the half-width.
 */
export function placeBoxAhead(camera: Camera, half: number, middle: Vector3): void {
  const { position } = camera;
  // (the way the camera looks, written into `middle` until that is known)
  const { x: lookX, y: lookY, z: lookZ } = camera.getWorldDirection(middle);
  const alongGround = lengthOfSides(lookX, lookZ);
  const meetsGroundAt =
    lookY < shadows.lookDownLimit ? (position.y * alongGround) / -lookY : shadows.skyReach;
  const ahead = Math.min(half * shadows.furthestAheadShare, meetsGroundAt);
  middle.set(position.x, 0, position.z);
  if (alongGround > shadows.flatLookLimit) {
    middle.x += (lookX / alongGround) * ahead;
    middle.z += (lookZ / alongGround) * ahead;
  }
}
