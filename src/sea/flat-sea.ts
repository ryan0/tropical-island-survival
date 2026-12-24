import type { Mesh, ShaderMaterial } from 'three';
import { FULL_TURN } from '../core/maths';
import type { IslandShape } from '../world/island-shape';
import { seaConfig } from './sea-config';
import { waterConfig } from './water-config';
import type { WaterSheet } from './water-materials';
import { createWaterStrip } from './water-strip';

// The sea where no wave moves its mesh: the far sea, a flat ring from the wave mesh's outer edge
// out to the horizon, and the lagoon, a flat sheet that ends a little way in under its shore.
//
// They were one sheet, which ran on under the island and under the wave mesh, and the shader left
// those dots out one by one. The sea is drawn before the land, so from among the trees half the
// screen was water worked out and then covered by the ground. And a shader that may leave a dot
// out is one a phone's graphics card cannot take its shortcuts with.

export interface FlatSea {
  farSea: Mesh;
  lagoon: Mesh;
}

export interface FlatSeaDependencies {
  island: IslandShape;
  createMaterial: (sheet: WaterSheet) => ShaderMaterial;
}

const config = waterConfig.flatSea;

/** How far from the centre a sheet's rows lie in a direction, the outermost first. */
type RowsInDirection = (direction: number) => readonly number[];

function createSheet(rowsIn: RowsInDirection, material: ShaderMaterial): Mesh {
  const rowsOf = Array.from({ length: config.columns }, (_, column) =>
    rowsIn((column / config.columns) * FULL_TURN),
  );
  const { mesh } = createWaterStrip(
    {
      // (the last column is the first again)
      across: config.columns + 1,
      down: rowsOf[0].length,
      everyColumn: 1,
      everyRow: 1,
      pointAt(column, row) {
        const direction = ((column % config.columns) / config.columns) * FULL_TURN;
        const r = rowsOf[column % config.columns][row];
        return { x: Math.cos(direction) * r, z: Math.sin(direction) * r };
      },
      height: seaConfig.level,
      roomForWaves: 0,
    },
    material,
  );
  mesh.position.y = seaConfig.level;
  return mesh;
}

/**
 * How far out the lagoon's sheet must reach in each column's direction: to the furthest spot
 * inside the wave mesh's inner edge that is not well above the sea, or to that edge itself where
 * the land is low (the pass). A direction takes the furthest of its own and its neighbours'.
 */
function lagoonReaches(island: IslandShape): number[] {
  const { columns, lagoon } = config;
  const own = Array.from({ length: columns }, (_, column) => {
    const direction = (column / columns) * FULL_TURN;
    const [x, z] = [Math.cos(direction), Math.sin(direction)];
    const waveMeshBegins = island.radius(direction) - config.underWaveMesh.upTheBeach;
    let r = waveMeshBegins;
    while (r > 0 && island.groundHeight(x * r, z * r) > lagoon.hiddenByGroundAbove) {
      r -= lagoon.lookedForEvery;
    }
    return Math.min(r + lagoon.goesOnUnderShore, waveMeshBegins);
  });
  return own.map((reach, column) =>
    Math.max(reach, own[(column + 1) % columns], own[(column + columns - 1) % columns]),
  );
}

export function createFlatSea({ island, createMaterial }: FlatSeaDependencies): FlatSea {
  const { underWaveMesh, farSea: farSeaRows, columns } = config;
  const waveMeshEnds = waterConfig.waveMesh.rows.outerEdge - underWaveMesh.shortOfOuterEdge;
  const farSea = createSheet((direction) => {
    const begins = island.radius(direction) + island.offshoreOfReef(waveMeshEnds, direction);
    return [farSeaRows.radius, ...farSeaRows.rowsBeyondWaveMesh.map((by) => begins + by), begins];
  }, createMaterial('far sea'));
  farSea.renderOrder = waterConfig.drawnBeforeLand.farSea;

  const reaches = lagoonReaches(island);
  const lagoon = createSheet((direction) => {
    const reach = reaches[Math.round((direction / FULL_TURN) * columns) % columns];
    return config.lagoon.rowsAtShareOfReach.map((share) => share * reach);
  }, createMaterial('lagoon'));
  lagoon.renderOrder = waterConfig.drawnBeforeLand.lagoon;
  // (the far sea is always in view)
  lagoon.frustumCulled = true;
  return { farSea, lagoon };
}
