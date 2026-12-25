import type { Frustum, Group, Scene, ShaderMaterial, Vector3 } from 'three';
import type { IslandShape } from '../world/island-shape';
import type { BehindLand } from './behind-land';
import { waterConfig } from './water-config';
import type { WaterSheet } from './water-materials';
import { rowsThroughStretches } from './water-strip';
import { createWaterTiles, sectorsOfColumns } from './water-tiles';

// The wave mesh: a ring of water hugging the atoll, from 9 m up the ocean beach out into the open sea. Rows are lines
// of equal distance along the reef; columns fan out round the atoll. Its vertex shader is the most expensive thing in
// the scene, so the ring is cut into tiles (water-tiles.ts): round the atoll into sectors, and each sector across,
// where the reef's zones meet.

export interface WaveMeshDependencies {
  scene: Scene;
  island: IslandShape;
  createMaterial: (sheet: WaterSheet) => ShaderMaterial;
}

export interface WaveMesh {
  /** Every tile at every level of detail. */
  group: Group;
  /** Its finest tiles' and the others'. */
  materials: readonly ShaderMaterial[];
  /** Its size, for the debug panel. */
  description: string;
  /** Shows each tile in view and not behind the land at the level of detail its distance calls for; hides the rest. */
  showTilesInView: (view: Frustum, eye: Vector3, behindLand: BehindLand) => void;
  /** A debug switch: while it is on no tile is drawn at its finest, to see what the finest costs. */
  drawCoarsely: (isCoarse: boolean) => void;
}

const config = waterConfig.waveMesh;

/** The distance off the beach of each row, from the open sea inwards. */
function rowDistances(): number[] {
  const { rows } = config;
  const { openSea, farOut } = rows;
  const distances: number[] = [];
  let distance: number = rows.outerEdge;
  for (; distance > farOut.to; distance -= farOut.spacing) distances.push(distance);
  let spacing: number = openSea.firstSpacing;
  while (distance > rows.stretchesFrom) {
    distances.push(distance);
    spacing = Math.max(openSea.leastSpacing, spacing / openSea.shrinkFactor);
    distance -= spacing;
  }
  return distances.concat(rowsThroughStretches(rows.stretchesFrom, rows.stretches, rows.innerEdge));
}

export function createWaveMesh({ scene, island, createMaterial }: WaveMeshDependencies): WaveMesh {
  const material = createMaterial('wave mesh');
  const materialNearEye = createMaterial('wave mesh near the eye');
  const materialFarOut = createMaterial('open sea');
  const tiles = createWaterTiles(
    scene,
    config,
    waterConfig.drawnBeforeLand.waveMesh,
    waterConfig.behindLand.standsUpTo.ocean,
  );

  const distances = rowDistances();
  // The rows the tiles of a sector end at, from the open sea inwards. Tiles meet and do not lap: where one lay over
  // the next at the same height, now the one was in front and now the other, and from high up the joins flickered.
  const firstRowWithin = (along: number) => distances.findIndex((distance) => distance <= along);
  const cuts = [0, ...config.cutAcrossAt.map(firstRowWithin), distances.length - 1];
  for (const directions of sectorsOfColumns()) {
    // (from the beach out, which is also the order they are drawn in: water-strip.ts says why)
    for (let cut = cuts.length - 2; cut >= 0; cut--) {
      const tileDistances = distances.slice(cuts[cut], cuts[cut + 1] + 1);
      const isFarOut = cut === 0;
      tiles.add({
        directions,
        rows: tileDistances.length,
        pointAt(direction, row) {
          const r = island.radius(direction) + island.offshoreOfReef(tileDistances[row], direction);
          return { x: Math.cos(direction) * r, z: Math.sin(direction) * r };
        },
        detail: isFarOut ? config.detailFarOut : config.detail,
        ...(isFarOut ? { material: materialFarOut } : { material, materialNearEye }),
      });
    }
  }

  return {
    group: tiles.group,
    materials: [materialNearEye, material],
    description: `${(config.columns + 1) * distances.length} vertices in ${tiles.count()} tiles`,
    showTilesInView: tiles.showInView,
    drawCoarsely: tiles.drawCoarsely,
  };
}
