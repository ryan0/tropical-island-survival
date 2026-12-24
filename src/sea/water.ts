import {
  Frustum,
  Matrix4,
  type Group,
  type Mesh,
  type PerspectiveCamera,
  type Scene,
  type ShaderMaterial,
} from 'three';
import type { IslandShape } from '../world/island-shape';
import type { Point } from '../world/landmarks';
import { createFlatSea } from './flat-sea';
import { createLagoonShoreBand } from './lagoon-shore-band';
import { waterConfig } from './water-config';
import type { WaterSheet } from './water-materials';
import { createWaveMesh } from './wave-mesh';

export interface WaterDependencies {
  scene: Scene;
  camera: PerspectiveCamera;
  island: IslandShape;
  /** The middle of the sandbank in the lagoon, which the lagoon shore band also goes round. */
  sandbank: Point;
  /** Makes the material of each sheet of water; each is made once, as the sheet is built. */
  createMaterial: (sheet: WaterSheet) => ShaderMaterial;
}

export interface WaterFrame {
  /** The wind's strength, 0 to 1. */
  wind: number;
  isCameraUnderWater: boolean;
}

export interface Water {
  farSea: Mesh;
  lagoon: Mesh;
  /** Every sector of the wave mesh. */
  waveMesh: Group;
  waveMaterial: ShaderMaterial;
  /** A debug switch: the wave mesh drawn no finer than its middle level of detail. */
  drawWaveMeshCoarsely: (isCoarse: boolean) => void;
  bandPieces: Mesh[];
  /** The sizes of the wave mesh and the lagoon shore band, for the debug panel. */
  waveMeshDescription: string;
  bandDescription: string;
  update(frame: WaterFrame): void;
}

/**
 * The surface of the sea: the far sea, the lagoon, the wave mesh round the atoll and the band
 * along the lagoon's shore. Each frame only the pieces in view are drawn, each wave-mesh sector at
 * the level of detail its distance suits.
 */
export function createWater(dependencies: WaterDependencies): Water {
  const { scene, camera, island, sandbank, createMaterial } = dependencies;
  const { farSea, lagoon } = createFlatSea({ island, createMaterial });
  scene.add(farSea, lagoon);
  const waveMesh = createWaveMesh({ scene, island, createMaterial });
  const band = createLagoonShoreBand({ scene, island, sandbank, createMaterial });
  const view = new Frustum();
  const viewProjection = new Matrix4();

  return {
    farSea,
    lagoon,
    waveMesh: waveMesh.group,
    waveMaterial: waveMesh.material,
    drawWaveMeshCoarsely: waveMesh.drawCoarsely,
    bandPieces: band.pieces,
    waveMeshDescription: waveMesh.description,
    bandDescription: band.description,

    update({ wind, isCameraUnderWater }) {
      camera.updateMatrixWorld();
      viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      view.setFromProjectionMatrix(viewProjection);
      waveMesh.showTilesInView(view, camera.position);

      // The band only in a high wind, and not while the eye is under water.
      if (wind > waterConfig.highWindFrom && !isCameraUnderWater)
        band.showPiecesInView(view, camera.position);
      else band.hide();
    },
  };
}
