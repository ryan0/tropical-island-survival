import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { RandomStreams } from '../core/random';
import type { SharedUniforms } from '../core/shared-uniforms';
import { canDrawHalfFloats } from '../shaders/half-float-pictures';
import { windDirection } from '../sky/weather';
import type { IslandShape } from '../world/island-shape';
import { createBillowsPicture } from './billows-picture';
import { createBreaker, type Breaker } from './breaker';
import { createBreakerShapesPicture } from './breaker-shapes-picture';
import { createChop } from './chop';
import { createCrestLine, type CrestLine } from './crest-line';
import { createCrestPicture, type BreakLines, type CrestPicture } from './crest-picture';
import { createCrestStatePicture, type CrestStatePicture } from './crest-state-picture';
import { createFloorHeightPicture } from './floor-height-picture';
import { createFoamPicture, type FoamPicture } from './foam-picture';
import { createGentleFloorPicture } from './gentle-floor-picture';
import { createRipplesPicture } from './ripples-picture';
import { seaConfig } from './sea-config';
import { createSeaDefines, type SeaDefines } from './sea-defines';
import { createSeaFloorPictures, type SeaFloorPictures } from './sea-floor-pictures';
import { createSeaState, type SeaState } from './sea-state';
import { createShoreRoundPicture } from './shore-round-picture';
import type { SurfObstacle } from './spray';
import { withSurfObstacles } from './surf-obstacles';
import { createSurfPuffsPicture } from './surf-puffs';
import { createSwashPicture } from './swash-picture';
import { canPictureBeSoftened } from './under-water-picture';
import { createWater, type Water } from './water';
import { createWaterMaterials, type WaterMaterials } from './water-materials';
import { createWaveModel, type WaveModel } from './wave-model';

export interface SeaDependencies {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  randomStream: RandomStreams;
  island: IslandShape;
  uniforms: SharedUniforms;
  /** The photographs of thrown water (surf-puffs.ts). */
  surfPuffs: HTMLImageElement;
  maxAnisotropy: number;
  /** How many metres of sea the picture of the clouds' shade spans. */
  cloudShadeSpan: number;
}

export interface Sea {
  /** The lines its waves break on, on the reef and on the sand. */
  readonly breakLines: BreakLines;
  readonly seaFloor: SeaFloorPictures;
  readonly crestOutsideLine: CrestPicture['crestOutsideLine'];
  /** How much of each swell there is now. */
  readonly state: SeaState;
  /** What the shaders do to the surface, for the program to ask. */
  readonly waves: WaveModel;
  readonly defines: SeaDefines;
  readonly materials: WaterMaterials;
  readonly water: Water;
  readonly breaker: Breaker;
  readonly crestLine: CrestLine;
  /** The pictures drawn afresh in a frame, where the graphics card can draw them. */
  readonly foamPicture: FoamPicture | null;
  readonly crestState: CrestStatePicture | null;
  readonly drawSwash: (() => void) | null;
  /** Has the water foam round the biggest things that stand in the surf. Gives them the biggest first. */
  foamRound(standInSurf: readonly SurfObstacle[]): readonly SurfObstacle[];
}

/** Puts the sea together: the pictures of its floor and its waves, the water, and what breaks on the reef and the shore. */
export function createSea(dependencies: SeaDependencies): Sea {
  const { renderer, scene, camera, randomStream, island, uniforms } = dependencies;
  const { surfPuffs, maxAnisotropy, cloudShadeSpan } = dependencies;

  const breakLines: BreakLines = {
    reef: (direction) => island.reefFromCentre(seaConfig.reefBreak, direction),
    shore: (direction) => island.reefFromCentre(seaConfig.shoreBreak, direction),
  };
  const seaFloor = createSeaFloorPictures(island.groundHeight, breakLines.reef);
  uniforms.uSeaFloor.value = seaFloor.floor;
  uniforms.uBreakTimes.value = seaFloor.breaks;
  const floorHeight = createFloorHeightPicture(renderer);
  uniforms.uFloorHeight.value = floorHeight?.texture ?? null;
  uniforms.uGentleFloor.value = createGentleFloorPicture(renderer, uniforms.uFloorHeight.value);
  uniforms.uShoreRound.value = createShoreRoundPicture();
  const crests = createCrestPicture(seaFloor, breakLines);
  uniforms.uCrests.value = crests.texture;
  uniforms.uBreakerShapes.value = createBreakerShapesPicture();
  uniforms.uBillows.value = createBillowsPicture(randomStream('billows'));
  uniforms.uRipples.value = createRipplesPicture(randomStream('ripples'), maxAnisotropy);
  uniforms.uSurfPuffs.value = createSurfPuffsPicture(surfPuffs);

  const chop = createChop(windDirection(), island.inlet, {
    long: uniforms.uChopLong.value,
    short: uniforms.uChopShort.value,
  });
  const state = createSeaState(uniforms.uSwellStrengths.value, chop);
  const waves = createWaveModel(island, seaFloor, uniforms.uSwellStrengths.value, chop);
  const defines = createSeaDefines({
    cloudShadeSpan,
    windDirection: windDirection(),
    chopDefines: chop.defines,
    openSeaSpeed: seaFloor.openSeaSpeed,
  });

  const materials = createWaterMaterials({
    uniforms,
    defines: defines.water,
    isPictureSoftened: canPictureBeSoftened(renderer),
    isFoamKept: canDrawHalfFloats(renderer),
  });
  const foamPicture = createFoamPicture({
    renderer,
    uniforms,
    islandRadius: island.radius,
    waveDefines: defines.waves,
  });
  const crestState = createCrestStatePicture({
    renderer,
    uniforms,
    breakerDefines: defines.breaker,
  });
  const drawSwash = createSwashPicture({ renderer, uniforms, waveDefines: defines.waves });
  const water = createWater({
    scene,
    camera,
    island,
    sandbank: island.sandbank,
    createMaterial: materials.create,
  });
  const crestLine = createCrestLine({ scene, uniforms, waveDefines: defines.waves });
  const breaker = createBreaker({
    scene,
    createMaterial: materials.create,
    uniforms,
    breakerDefines: defines.breaker,
    breakLines,
    crestFollowed: { reef: seaFloor.crestFollowed, shore: crests.shoreCrestFollowed },
    uBreakerShown: uniforms.uBreakerShown,
  });

  return {
    breakLines,
    seaFloor,
    crestOutsideLine: crests.crestOutsideLine,
    state,
    waves,
    defines,
    materials,
    water,
    breaker,
    crestLine,
    foamPicture,
    crestState,
    drawSwash,

    foamRound(standInSurf) {
      const biggestFirst = [...standInSurf].sort((a, b) => b.radius - a.radius);
      if (floorHeight !== null) {
        const { texture } = withSurfObstacles(renderer, floorHeight, biggestFirst);
        uniforms.uFloorHeight.value = texture;
      }
      return biggestFirst;
    },
  };
}
