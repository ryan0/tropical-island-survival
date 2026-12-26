import { Vector3, type PerspectiveCamera } from 'three';

// What the camera may see, with something to spare on every side. What is drawn for the plants
// in view is picked out by it, and picked out again only when the eye has turned or moved by half
// of what is to spare: until then nothing can have come into view that was left out.
// (Little to spare: an upright phone sees forty degrees across, and four more on either side were up to
// a tenth more corners to draw, looking back at the island from the water. Picking twice as often while the
// eye turns costs a thirtieth of the program's time.)

const TO_SPARE = { turning: (2 * Math.PI) / 180, moving: 0.3 } as const;
const PICKED_AGAIN_AFTER = { turning: Math.cos(TO_SPARE.turning / 2), moving: 0.15 } as const;

export interface ViewToSpare {
  /** Once a frame, when the camera stands where the frame is drawn from. */
  update(camera: PerspectiveCamera): void;
  /** Whether what is in view is to be picked out again: the eye has turned, or moved, or sees wider. */
  readonly hasChanged: boolean;
  /** Whether any of a ball may be seen before what is in view is next picked out. */
  maySee(x: number, y: number, z: number, radius: number): boolean;
}

export function createViewToSpare(): ViewToSpare {
  const pickedFrom = new Vector3(Infinity, Infinity, Infinity);
  const pickedLooking = new Vector3();
  const looking = new Vector3();
  let pickedWithin = 0;
  let hasChanged = true;
  /** The way from the world to the eye, and the slopes of the view's sides with what is to spare. */
  let seen: ArrayLike<number> = [];
  let [cosUp, sinUp, cosAcross, sinAcross] = [1, 0, 1, 0];

  return {
    update(camera) {
      camera.getWorldDirection(looking);
      const seesWithin = camera.fov * camera.aspect;
      hasChanged =
        looking.dot(pickedLooking) <= PICKED_AGAIN_AFTER.turning ||
        camera.position.distanceTo(pickedFrom) >= PICKED_AGAIN_AFTER.moving ||
        seesWithin !== pickedWithin;
      if (hasChanged) {
        pickedLooking.copy(looking);
        pickedFrom.copy(camera.position);
        pickedWithin = seesWithin;
      }
      seen = camera.matrixWorldInverse.elements;
      const halfUp = (camera.fov * Math.PI) / 360;
      const halfAcross = Math.atan(Math.tan(halfUp) * camera.aspect);
      cosUp = Math.cos(halfUp + TO_SPARE.turning);
      sinUp = Math.sin(halfUp + TO_SPARE.turning);
      cosAcross = Math.cos(halfAcross + TO_SPARE.turning);
      sinAcross = Math.sin(halfAcross + TO_SPARE.turning);
    },

    get hasChanged() {
      return hasChanged;
    },

    maySee(x, y, z, radius) {
      const reaches = radius + TO_SPARE.moving;
      // (from the eye, by its own axes; then how far outside each pair of the view's sides)
      const across = Math.abs(seen[0] * x + seen[4] * y + seen[8] * z + seen[12]);
      const up = Math.abs(seen[1] * x + seen[5] * y + seen[9] * z + seen[13]);
      const ahead = -(seen[2] * x + seen[6] * y + seen[10] * z + seen[14]);
      return (
        across * cosAcross - ahead * sinAcross <= reaches && up * cosUp - ahead * sinUp <= reaches
      );
    },
  };
}
