import {
  BufferGeometry,
  Float32BufferAttribute,
  Quaternion,
  Vector3,
  type InstancedMesh,
  type Material,
  type Scene,
} from 'three';
import { addInstances } from '../world/instances';
import type { LieOfGround } from '../world/touch-shades/cut-from-ground';

const UP = new Vector3(0, 1, 0);

/**
 * Returns what turns a thing by `yaw` about the upright axis and then leans it to stand square on ground that lies
 * so. The turn it gives is the same object every time, so it is safe to call every frame.
 */
export function createTurnOnGround(): (lie: LieOfGround, yaw: number) => Quaternion {
  const groundsUp = new Vector3();
  const facing = new Quaternion();
  const lean = new Quaternion();

  return (lie, yaw) => {
    groundsUp.set(-lie.risesX, 1, -lie.risesZ).normalize();
    return facing.setFromAxisAngle(UP, yaw).premultiply(lean.setFromUnitVectors(UP, groundsUp));
  };
}

/** The stretch of ground a card covers, in the lengths of what it lies under. */
export interface CardExtent {
  fromX: number;
  toX: number;
  fromZ: number;
  toZ: number;
}

/** Cards that lie on the ground, `above` it, for the shades of things that move. */
export function addCardsOnGround(
  scene: Scene,
  name: string,
  { fromX, toX, fromZ, toZ }: CardExtent,
  above: number,
  material: Material,
  count: number,
): InstancedMesh {
  const card = new BufferGeometry();
  const y = above;
  card.setAttribute(
    'position',
    new Float32BufferAttribute([fromX, y, fromZ, fromX, y, toZ, toX, y, toZ, toX, y, fromZ], 3),
  );
  card.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = addInstances(scene, card, material, count);
  mesh.name = name;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}
