import type { Mesh, Scene, ShaderMaterial } from 'three';
import { FULL_TURN } from '../core/maths';
import type { IslandShape } from '../world/island-shape';
import { seaConfig } from './sea-config';
import { waterConfig } from './water-config';
import type { WaterSheet } from './water-materials';
import { createWaterStrip } from './water-strip';

// The far sea, whose mesh no wave moves: a flat ring from the wave mesh's outer edge out to the horizon.
//
// It once ran on under the island and under the wave mesh, and the shader left those dots out one by one. The sea is
// drawn before the land, so from among the trees half the screen was water worked out and then covered by the ground.
// And a shader that may leave a dot out is one a phone's graphics card cannot take its shortcuts with.

export interface FarSeaDependencies {
  scene: Scene;
  island: IslandShape;
  createMaterial: (sheet: WaterSheet) => ShaderMaterial;
}

const config = waterConfig.farSea;

export function createFarSea({ scene, island, createMaterial }: FarSeaDependencies): Mesh {
  const { columns, underWaveMesh, radius, rowsBeyondWaveMesh } = config;
  const waveMeshEnds = waterConfig.waveMesh.rows.outerEdge - underWaveMesh;
  // How far from the centre its rows lie in each column's direction, the outermost first.
  const rowsOf = Array.from({ length: columns }, (_, column) => {
    const direction = (column / columns) * FULL_TURN;
    const begins = island.radius(direction) + island.offshoreOfReef(waveMeshEnds, direction);
    return [radius, ...rowsBeyondWaveMesh.map((by) => begins + by), begins];
  });
  const { mesh } = createWaterStrip(
    {
      // (the last column is the first again)
      across: columns + 1,
      down: rowsOf[0].length,
      everyColumn: 1,
      everyRow: 1,
      pointAt(column, row) {
        const direction = ((column % columns) / columns) * FULL_TURN;
        const r = rowsOf[column % columns][row];
        return { x: Math.cos(direction) * r, z: Math.sin(direction) * r };
      },
      height: seaConfig.level,
      roomForWaves: 0,
    },
    createMaterial('far sea'),
  );
  mesh.position.y = seaConfig.level;
  // (It is always in view.)
  mesh.renderOrder = waterConfig.drawnBeforeLand.farSea;
  scene.add(mesh);
  return mesh;
}
