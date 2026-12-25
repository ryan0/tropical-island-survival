import { Vector3, type PerspectiveCamera, type Scene } from 'three';
import type { Moment } from '../core/moment';
import { DEBUG_COLOURS, type SharedUniforms } from '../core/shared-uniforms';
import type { IslandShape } from '../world/island-shape';
import { createBehindLand, type BehindLand } from './behind-land';
import type { Sea } from './sea';
import { createSeaDrawnWhen, type SeaDrawnWhenDependencies } from './sea-drawn-when';
import type { SeaInView } from './sea-in-view';
import type { SeaAsSeen } from './water-materials';

export interface SeaForTheEyeDependencies {
  sea: Sea;
  /** Everything there is, with every sheet of the sea in it. */
  scene: Scene;
  camera: PerspectiveCamera;
  uniforms: SharedUniforms;
  island: IslandShape;
  seaInView: SeaInView;
  /** Whether plants stand about a spot. */
  isPlanted: SeaDrawnWhenDependencies['isPlanted'];
  /** Whether anyone's wake is on the water, at so many seconds since the island was built. */
  isWakeSeenAt: (sinceStart: number) => boolean;
}

export interface SeaForTheEye {
  /** What of the sea lies behind the land, from where the eye stands. */
  readonly behindLand: BehindLand;
  /**
   * Once a frame, when the camera stands where the frame is drawn from and the light of the moment is set.
   * `shapesChosenFrom`: where the detail of what is drawn is chosen from.
   */
  update(moment: Moment, shapesChosenFrom: Vector3): void;
}

/** Makes the sea ready for the eye that is about to see it: what of it is drawn, when, by which shader, and its pictures. */
export function createSeaForTheEye(dependencies: SeaForTheEyeDependencies): SeaForTheEye {
  const { sea, scene, camera, uniforms, island, seaInView, isPlanted, isWakeSeenAt } = dependencies;
  const behindLand = createBehindLand(island);
  const seaDrawnWhen = createSeaDrawnWhen({ scene, camera, isPlanted });
  const looks = new Vector3();
  const asSeen: SeaAsSeen = {
    isEyeUnderWater: false,
    wind: 0,
    showsDebugColours: false,
    hasNight: false,
    hasWake: false,
  };

  return {
    behindLand,

    update(moment, shapesChosenFrom) {
      const { isCameraUnderWater, isSeaDrained, isClockStopped, wind } = moment;

      camera.getWorldDirection(looks);
      seaDrawnWhen.choose(camera.position, looks);
      seaInView.update(seaDrawnWhen.isAfterLand && !isCameraUnderWater && !isSeaDrained);
      behindLand.lookFrom(camera.position, !isCameraUnderWater);
      sea.water.update(moment, seaInView.within, behindLand);

      if (isClockStopped) sea.state.set(moment.groundswellOverride, wind);
      else sea.state.update(moment.dt, wind);

      asSeen.isEyeUnderWater = isCameraUnderWater;
      asSeen.wind = wind;
      asSeen.showsDebugColours = DEBUG_COLOURS.includes(uniforms.uDebugMode.value);
      asSeen.hasNight = uniforms.uNight.value > 0;
      asSeen.hasWake = isWakeSeenAt(moment.sinceStart);
      sea.materials.suit(asSeen);

      sea.drawSwash?.();
      sea.breaker.chooseDetail(shapesChosenFrom, seaInView, behindLand);
      sea.foamPicture?.update(camera);
      if (sea.breaker.isAnyInView) {
        sea.crestState?.update(camera.position, isClockStopped ? 0 : moment.realSeconds);
      }
    },
  };
}
