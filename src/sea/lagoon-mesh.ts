import type { Frustum, Group, Scene, ShaderMaterial, Vector3 } from 'three';
import type { IslandShape } from '../world/island-shape';
import type { BehindLand } from './behind-land';
import { waterConfig } from './water-config';
import type { WaterSheet } from './water-materials';
import { createWaterTiles, sectorsOfColumns } from './water-tiles';

// The lagoon: a mesh that the wind's chop moves (waves.glsl's chopInLagoon), from a little way in under its own shore
// to the sandbank in its middle. Across the inlet it begins on the wave mesh's innermost row, with the same columns, so
// that the two are one sheet of water. (It was flat, and the wave mesh was not: in a wind a gap up to a metre high stood
// open between them, with the bare floor behind it; and from the horns one saw where the sea ended and a pond began.)

export interface LagoonMeshDependencies {
  scene: Scene;
  island: IslandShape;
  createMaterial: (sheet: WaterSheet) => ShaderMaterial;
}

export interface LagoonMesh {
  /** Every tile at every level of detail. */
  group: Group;
  material: ShaderMaterial;
  /** Shows each tile in view and not behind the land at the level of detail its distance calls for; hides the rest. */
  showTilesInView: (view: Frustum, eye: Vector3, behindLand: BehindLand) => void;
}

const config = waterConfig.lagoonMesh;

/**
 * How far out it must reach in each of these directions, which go round the atoll in order: to the furthest spot inside
 * the wave mesh's inner edge that is not well above the sea, or to that edge itself where the land is low (the inlet).
 * A direction takes the furthest of its own and its neighbours', but no further than that edge.
 */
function reaches(island: IslandShape, directions: readonly number[]): Map<number, number> {
  const { innerEdge } = waterConfig.waveMesh.rows;
  const waveMeshBegins = directions.map(
    (direction) => island.radius(direction) + island.offshoreOfReef(innerEdge, direction),
  );
  const own = directions.map((direction, column) => {
    const [x, z] = [Math.cos(direction), Math.sin(direction)];
    let r = waveMeshBegins[column];
    while (r > 0 && island.groundHeight(x * r, z * r) > config.hiddenByGroundAbove) {
      r -= config.lookedForEvery;
    }
    return r + config.goesOnUnderShore;
  });
  const last = directions.length - 1;
  return new Map(
    directions.map((direction, column) => [
      direction,
      Math.min(
        waveMeshBegins[column],
        Math.max(
          own[column],
          own[column === last ? 1 : column + 1],
          own[column === 0 ? last - 1 : column - 1],
        ),
      ),
    ]),
  );
}

export function createLagoonMesh({
  scene,
  island,
  createMaterial,
}: LagoonMeshDependencies): LagoonMesh {
  const material = createMaterial('lagoon');
  const tiles = createWaterTiles(
    scene,
    config,
    waterConfig.drawnBeforeLand.lagoon,
    waterConfig.behindLand.standsUpTo.lagoon,
  );
  const sectors = sectorsOfColumns();
  const reachIn = reaches(island, [...new Set(sectors.flat())]);
  for (const directions of sectors) {
    for (const { from, to, rows, detail } of config.rings) {
      tiles.add({
        directions,
        rows: rows + 1,
        pointAt(direction, row) {
          const r = (reachIn.get(direction) ?? 0) * (from + ((to - from) * row) / rows);
          return { x: Math.cos(direction) * r, z: Math.sin(direction) * r };
        },
        detail,
        material,
      });
    }
  }
  return { group: tiles.group, material, showTilesInView: tiles.showInView };
}
