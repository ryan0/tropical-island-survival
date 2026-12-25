import { Mesh, type Object3D, type PerspectiveCamera, type Vector3 } from 'three';
import { waterConfig } from './water-config';

// Whether the sea is drawn before the land or after it. Both are solid, so the picture is the same either
// way, but whichever comes second is coloured only where the first has not hidden it. From the open beach
// the sea hides the ground under the waves, and comes first; among the plants, or looking along them, the
// leaves hide the sea, which cost a tenth to a sixth of a frame to colour behind them. (But to an
// eye that wades towards the beach the plants are ahead and the waves at its feet: so the shallows round the eye come after
// the sea either way, world/terrain-tiles.ts.)

export interface SeaDrawnWhen {
  /** Whether it is drawn after the land in the frame last chosen for. */
  readonly isAfterLand: boolean;
  /** Chooses for the frame about to be drawn, by where the eye is and the way it looks. */
  choose(eye: Vector3, looks: Vector3): void;
}

export interface SeaDrawnWhenDependencies {
  /** Everything there is, with every sheet of the sea in it. */
  scene: Object3D;
  camera: PerspectiveCamera;
  /** Whether plants stand about a spot: behind the back of both beaches. */
  isPlanted: (x: number, z: number) => boolean;
}

const { afterLandBy, plantsLookedFor } = waterConfig.seaDrawnWhen;

export function createSeaDrawnWhen(dependencies: SeaDrawnWhenDependencies): SeaDrawnWhen {
  const { scene, camera, isPlanted } = dependencies;
  // (nothing else is drawn before the land: `drawnBeforeLand` in water-config.ts)
  const sheets: Object3D[] = [];
  scene.traverse((thing) => {
    if (thing instanceof Mesh && thing.renderOrder < 0) sheets.push(thing);
  });
  let isAfterLand = false;

  /** How many of the spots looked at along the view are planted, as a share of them. */
  function plantedShare(eye: Vector3, looks: Vector3): number {
    const heading = Math.atan2(looks.z, looks.x);
    const halfAcross = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    let planted = 0;
    let lookedAt = 0;
    for (const aside of plantsLookedFor.acrossTheView) {
      const x = Math.cos(heading + aside * halfAcross);
      const z = Math.sin(heading + aside * halfAcross);
      for (const metres of plantsLookedFor.metresAhead) {
        lookedAt++;
        if (isPlanted(eye.x + x * metres, eye.z + z * metres)) planted++;
      }
    }
    return planted / lookedAt;
  }

  return {
    get isAfterLand() {
      return isAfterLand;
    },
    choose(eye, looks) {
      const comesAfter = plantedShare(eye, looks) >= plantsLookedFor.enough;
      if (comesAfter === isAfterLand) return;
      isAfterLand = comesAfter;
      for (const sheet of sheets) sheet.renderOrder += comesAfter ? afterLandBy : -afterLandBy;
    },
  };
}
