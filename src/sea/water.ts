import {
  type Frustum,
  type Group,
  type Mesh,
  type PerspectiveCamera,
  type Scene,
  type ShaderMaterial,
} from 'three';
import type { Moment } from '../core/moment';
import type { IslandShape } from '../world/island-shape';
import type { Point } from '../world/landmarks';
import type { BehindLand } from './behind-land';
import { createFarSea } from './far-sea';
import { createLagoonMesh } from './lagoon-mesh';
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

export interface Water {
  farSea: Mesh;
  /** Every tile of the lagoon. */
  lagoon: Group;
  lagoonMaterial: ShaderMaterial;
  /** Every sector of the wave mesh. */
  waveMesh: Group;
  waveMaterials: readonly ShaderMaterial[];
  /** A debug switch: the wave mesh drawn no finer than its middle level of detail. */
  drawWaveMeshCoarsely: (isCoarse: boolean) => void;
  bandPieces: Mesh[];
  /** The sizes of the wave mesh and the lagoon shore band, for the debug panel. */
  waveMeshDescription: string;
  bandDescription: string;
  /**
   * `seaShowsWithin`: all that the eye sees in the part of the view any of the sea shows in
   * (sea-in-view.ts). `behindLand`: what of it lies behind the land, from where the eye stands.
   */
  update(
    moment: Pick<Moment, 'wind' | 'isCameraUnderWater'>,
    seaShowsWithin: Frustum,
    behindLand: BehindLand,
  ): void;
}

/**
 * The surface of the sea: the far sea, the lagoon, the wave mesh round the atoll and the band
 * along the lagoon's shore. Each frame only the pieces in view are drawn, each tile at the level of
 * detail its distance suits.
 */
export function createWater(dependencies: WaterDependencies): Water {
  const { scene, camera, island, sandbank, createMaterial } = dependencies;
  const farSea = createFarSea({ scene, island, createMaterial });
  const lagoon = createLagoonMesh({ scene, island, createMaterial });
  const waveMesh = createWaveMesh({ scene, island, createMaterial });
  const band = createLagoonShoreBand({ scene, island, sandbank, createMaterial });

  return {
    farSea,
    lagoon: lagoon.group,
    lagoonMaterial: lagoon.material,
    waveMesh: waveMesh.group,
    waveMaterials: waveMesh.materials,
    drawWaveMeshCoarsely: waveMesh.drawCoarsely,
    bandPieces: band.pieces,
    waveMeshDescription: waveMesh.description,
    bandDescription: band.description,

    update({ wind, isCameraUnderWater }, seaShowsWithin, behindLand) {
      waveMesh.showTilesInView(seaShowsWithin, camera.position, behindLand);
      lagoon.showTilesInView(seaShowsWithin, camera.position, behindLand);

      // The band only in a high wind, and not while the eye is under water.
      if (wind > waterConfig.highWindFrom && !isCameraUnderWater)
        band.showPiecesInView(seaShowsWithin, camera.position);
      else band.hide();
    },
  };
}
