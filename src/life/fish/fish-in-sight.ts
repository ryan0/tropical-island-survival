import { Euler, Quaternion, type Scene } from 'three';
import { staysUnderTheSea } from '../../sea/under-water-picture';
import { addInstances, createInstancePlacer } from '../../world/instances';
import type { FishKind } from './fish-kind';
import { createFishModel } from './fish-model';

/** The fish of one kind that are to be seen, put afresh each frame and drawn together. */
export interface FishInSight {
  /** Begins a frame: an eye above the sea is shown the fish's rough shape. */
  begin(time: number, isEyeAboveSea: boolean): void;
  /** One more fish, its nose turned about the upright axis and tipped up by so much (radians). */
  put(
    place: Readonly<{ x: number; y: number; z: number }>,
    yaw: number,
    pitch: number,
    length: number,
  ): void;
  /** Ends the frame: the fish that were put are drawn. */
  end(): void;
}

export function createFishInSight(
  scene: Scene,
  name: string,
  kind: FishKind,
  most: number,
): FishInSight {
  const { shape, shapeFromAbove, material, swimming } = createFishModel(kind);
  const mesh = addInstances(scene, shape, material, most);
  mesh.name = name;
  staysUnderTheSea(mesh);
  const placeInstance = createInstancePlacer();
  const heading = new Euler(0, 0, 0, 'YZX');
  const facing = new Quaternion();
  let shown = 0;

  return {
    begin(time, isEyeAboveSea) {
      swimming.value = time;
      mesh.geometry = isEyeAboveSea ? shapeFromAbove : shape;
      shown = 0;
    },
    put({ x, y, z }, yaw, pitch, length) {
      facing.setFromEuler(heading.set(0, yaw, pitch));
      placeInstance(mesh, shown++, x, y, z, facing, length, length, length);
    },
    end() {
      mesh.count = shown;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
